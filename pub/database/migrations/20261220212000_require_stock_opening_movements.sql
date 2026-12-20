create or replace function private.guard_stock_item_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op='INSERT' then
    if auth.uid() is null or new.created_by is distinct from auth.uid()
       or not private.has_workspace_role(new.workspace_id,array['owner','admin','manager']::text[]) then
      raise exception 'Only an authorised venue manager can create a stock item.' using errcode='42501';
    end if;
    if coalesce(new.current_quantity,0)<>0 then
      raise exception 'Create the item at zero and record opening stock as a stock movement.';
    end if;
    new.updated_at:=clock_timestamp();
    return new;
  end if;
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
create trigger trg_guard_stock_item_update before insert or update on public.stock_items
for each row execute function private.guard_stock_item_update();
