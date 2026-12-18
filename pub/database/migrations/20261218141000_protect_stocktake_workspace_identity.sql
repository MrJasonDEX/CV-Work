-- Prevent a stocktake from being reassigned or moved between workspaces.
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
  if new.workspace_id <> old.workspace_id or new.created_by <> old.created_by then
    raise exception 'A stocktake cannot be moved to another workspace or reassigned.';
  end if;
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
