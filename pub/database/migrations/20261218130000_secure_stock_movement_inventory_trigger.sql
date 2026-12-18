-- Keep inventory quantities in sync with the stock movement audit log.
-- Members may record movements; the trigger performs the protected quantity update.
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

  if new.movement_type in ('delivery', 'transfer_in', 'adjustment') then
    delta := new.quantity;
  elsif new.movement_type in ('sale', 'waste', 'transfer_out') then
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

drop trigger if exists trg_apply_stock_movement on public.stock_movements;
create trigger trg_apply_stock_movement
before insert on public.stock_movements
for each row execute function private.apply_stock_movement();

revoke all on function private.apply_stock_movement() from public, anon, authenticated;
