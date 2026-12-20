-- Stock on hand can only change through an immutable stock movement.
create or replace function private.guard_stock_item_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.workspace_id is distinct from old.workspace_id
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'A stock item cannot be moved or reassigned.';
  end if;
  if new.current_quantity is distinct from old.current_quantity then
    if coalesce(current_setting('app.stock_movement_update',true),'')<>'true' then
      raise exception 'On-hand stock can only be changed by recording a stock movement.';
    end if;
    perform pg_catalog.set_config('app.stock_movement_update','false',true);
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end;
$$;

drop trigger if exists trg_guard_stock_item_update on public.stock_items;
create trigger trg_guard_stock_item_update before update on public.stock_items
for each row execute function private.guard_stock_item_update();

create or replace function private.apply_stock_movement()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare current_qty numeric;delta numeric;item_workspace uuid;
begin
  if auth.uid() is null or not private.is_workspace_member(new.workspace_id) then
    raise exception 'You are not an active member of this workspace.';
  end if;
  select si.current_quantity,si.workspace_id into current_qty,item_workspace
  from public.stock_items si where si.id=new.stock_item_id for update;
  if not found or item_workspace<>new.workspace_id then raise exception 'Stock item does not belong to this workspace.'; end if;
  if new.movement_type in ('delivery','transfer_in','adjustment','stocktake_in') then delta:=new.quantity;
  elsif new.movement_type in ('sale','waste','transfer_out','stocktake_out') then delta:=-new.quantity;
  else raise exception 'Unsupported stock movement type.'; end if;
  if new.quantity is null or new.quantity<=0 or new.quantity::text in ('NaN','Infinity','-Infinity') then
    raise exception 'Stock movement quantity must be a positive finite number.';
  end if;
  if current_qty+delta<0 then raise exception 'This movement would take stock below zero. Current quantity: %.',current_qty; end if;
  perform pg_catalog.set_config('app.stock_movement_update','true',true);
  update public.stock_items set current_quantity=current_qty+delta,updated_at=clock_timestamp() where id=new.stock_item_id;
  return new;
end;
$$;
