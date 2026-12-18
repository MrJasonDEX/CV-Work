-- Add counted-stock sessions and reconcile variances into the movement audit log.
alter table public.stock_movements
  drop constraint if exists stock_movements_movement_type_check;
alter table public.stock_movements
  add constraint stock_movements_movement_type_check
  check (movement_type = any (array['delivery','sale','waste','adjustment','transfer_in','transfer_out','stocktake_in','stocktake_out']));

create or replace function private.apply_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_qty numeric;
  delta numeric;
  item_workspace uuid;
begin
  if auth.uid() is null or not private.is_workspace_member(new.workspace_id) then
    raise exception 'You are not an active member of this workspace.';
  end if;

  select si.current_quantity, si.workspace_id
    into current_qty, item_workspace
  from public.stock_items si
  where si.id = new.stock_item_id
  for update;

  if not found or item_workspace <> new.workspace_id then
    raise exception 'Stock item does not belong to this workspace.';
  end if;

  if new.movement_type in ('delivery', 'transfer_in', 'adjustment', 'stocktake_in') then
    delta := new.quantity;
  elsif new.movement_type in ('sale', 'waste', 'transfer_out', 'stocktake_out') then
    delta := -new.quantity;
  else
    raise exception 'Unsupported stock movement type.';
  end if;

  if current_qty + delta < 0 then
    raise exception 'This movement would take stock below zero. Current quantity: %.', current_qty;
  end if;

  update public.stock_items
  set current_quantity = current_qty + delta,
      updated_at = now()
  where id = new.stock_item_id;

  return new;
end;
$$;

create table if not exists public.stocktakes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  status text not null default 'in_progress' check (status in ('in_progress','completed','cancelled')),
  created_by uuid not null references auth.users(id),
  completed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists stocktakes_workspace_created_idx
  on public.stocktakes(workspace_id, created_at desc);

alter table public.stocktakes enable row level security;
grant select, insert, update on public.stocktakes to authenticated;
revoke all on public.stocktakes from anon;

drop policy if exists stocktakes_select_members on public.stocktakes;
create policy stocktakes_select_members
  on public.stocktakes for select to authenticated
  using (private.is_workspace_member(workspace_id));

drop policy if exists stocktakes_insert_members on public.stocktakes;
create policy stocktakes_insert_members
  on public.stocktakes for insert to authenticated
  with check (created_by = (select auth.uid()) and private.is_workspace_member(workspace_id));

drop policy if exists stocktakes_update_members on public.stocktakes;
create policy stocktakes_update_members
  on public.stocktakes for update to authenticated
  using (private.is_workspace_member(workspace_id))
  with check (private.is_workspace_member(workspace_id));

create or replace function private.reconcile_stocktake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  entry jsonb;
  item_id uuid;
  counted numeric;
  current_qty numeric;
  item_workspace uuid;
  variance numeric;
begin
  if old.status = 'completed' then
    raise exception 'A completed stocktake cannot be changed.';
  end if;
  if old.status = 'cancelled' then
    raise exception 'A cancelled stocktake cannot be completed or changed.';
  end if;

  if new.status = 'completed' and old.status <> 'completed' then
    if auth.uid() is null or not private.has_workspace_role(new.workspace_id, array['owner','admin','manager']) then
      raise exception 'Only a venue owner, admin or manager can complete a stocktake.';
    end if;

    if jsonb_array_length(new.items) = 0 then
      raise exception 'This stocktake has no items to reconcile.';
    end if;

    if exists (
      select value->>'stock_item_id'
      from jsonb_array_elements(new.items)
      group by value->>'stock_item_id'
      having count(*) > 1
    ) then
      raise exception 'A stock item can only appear once in a stocktake.';
    end if;

    for entry in select value from jsonb_array_elements(new.items)
    loop
      if nullif(entry->>'counted_quantity','') is null then
        raise exception 'Count every stock item before completing the stocktake.';
      end if;

      item_id := (entry->>'stock_item_id')::uuid;
      counted := (entry->>'counted_quantity')::numeric;

      if counted < 0 or counted::text in ('NaN','Infinity','-Infinity') then
        raise exception 'Enter a valid non-negative counted quantity.';
      end if;

      select si.current_quantity, si.workspace_id
        into current_qty, item_workspace
      from public.stock_items si
      where si.id = item_id
      for update;

      if not found or item_workspace <> new.workspace_id then
        raise exception 'A stocktake item no longer belongs to this workspace.';
      end if;

      variance := counted - current_qty;
      if variance > 0 then
        insert into public.stock_movements(workspace_id,stock_item_id,movement_type,quantity,reason,reference,created_by)
        values (new.workspace_id,item_id,'stocktake_in',variance,'Stocktake reconciliation',new.title,auth.uid());
      elsif variance < 0 then
        insert into public.stock_movements(workspace_id,stock_item_id,movement_type,quantity,reason,reference,created_by)
        values (new.workspace_id,item_id,'stocktake_out',abs(variance),'Stocktake reconciliation',new.title,auth.uid());
      end if;
    end loop;

    new.completed_by := auth.uid();
    new.completed_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_reconcile_stocktake on public.stocktakes;
create trigger trg_reconcile_stocktake
before update on public.stocktakes
for each row execute function private.reconcile_stocktake();

revoke all on function private.reconcile_stocktake() from public, anon, authenticated;
