-- Protect the stocktake snapshot and make count updates row-locked.
create or replace function private.reconcile_stocktake()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  entry jsonb; item_id uuid; counted numeric; current_qty numeric;
  item_workspace uuid; variance numeric; v_index integer;
begin
  if new.workspace_id is distinct from old.workspace_id or new.created_by is distinct from old.created_by
     or new.title is distinct from old.title or new.created_at is distinct from old.created_at then
    raise exception 'A stocktake snapshot cannot be reassigned or renamed.';
  end if;
  if old.status in ('completed','cancelled') then
    raise exception 'A closed stocktake cannot be changed.';
  end if;
  if new.status not in ('in_progress','completed','cancelled') then
    raise exception 'Invalid stocktake status.';
  end if;
  if jsonb_typeof(new.items)<>'array' or jsonb_array_length(new.items)<>jsonb_array_length(old.items) then
    raise exception 'Stocktake items cannot be added or removed after the count starts.';
  end if;
  if jsonb_array_length(old.items)>0 then
    for v_index in 0..jsonb_array_length(old.items)-1 loop
      if ((old.items -> v_index) - 'counted_quantity') is distinct from ((new.items -> v_index) - 'counted_quantity') then
        raise exception 'Stocktake item identity and expected quantities are fixed when the count starts.';
      end if;
      entry:=new.items->v_index;
      if jsonb_typeof(entry->'counted_quantity') not in ('null','number') and entry->'counted_quantity' is not null then
        raise exception 'Enter a valid non-negative counted quantity.';
      end if;
      counted:=nullif(entry->>'counted_quantity','')::numeric;
      if counted is not null and (counted<0 or counted::text in ('NaN','Infinity','-Infinity')) then
        raise exception 'Enter a valid non-negative counted quantity.';
      end if;
    end loop;
  end if;

  if new.status='completed' and old.status<>'completed' then
    if auth.uid() is null or not private.has_workspace_role(new.workspace_id,array['owner','admin','manager']::text[]) then
      raise exception 'Only a venue owner, admin or manager can complete a stocktake.' using errcode='42501';
    end if;
    if jsonb_array_length(new.items)=0 then raise exception 'This stocktake has no items to reconcile.'; end if;
    if exists(select value->>'stock_item_id' from jsonb_array_elements(new.items) group by value->>'stock_item_id' having count(*)>1) then
      raise exception 'A stock item can only appear once in a stocktake.';
    end if;
    for entry in select value from jsonb_array_elements(new.items) loop
      if nullif(entry->>'counted_quantity','') is null then raise exception 'Count every stock item before completing the stocktake.'; end if;
      item_id:=(entry->>'stock_item_id')::uuid;
      counted:=(entry->>'counted_quantity')::numeric;
      if counted<0 or counted::text in ('NaN','Infinity','-Infinity') then raise exception 'Enter a valid non-negative counted quantity.'; end if;
      select si.current_quantity,si.workspace_id into current_qty,item_workspace
      from public.stock_items si where si.id=item_id for update;
      if not found or item_workspace<>new.workspace_id then raise exception 'A stocktake item no longer belongs to this workspace.'; end if;
      variance:=counted-current_qty;
      if variance>0 then
        insert into public.stock_movements(workspace_id,stock_item_id,movement_type,quantity,reason,reference,created_by)
        values(new.workspace_id,item_id,'stocktake_in',variance,'Stocktake reconciliation',new.title,auth.uid());
      elsif variance<0 then
        insert into public.stock_movements(workspace_id,stock_item_id,movement_type,quantity,reason,reference,created_by)
        values(new.workspace_id,item_id,'stocktake_out',abs(variance),'Stocktake reconciliation',new.title,auth.uid());
      end if;
    end loop;
    new.completed_by:=auth.uid();new.completed_at:=clock_timestamp();
  elsif new.status='cancelled' then
    if not private.has_workspace_role(new.workspace_id,array['owner','admin','manager']::text[]) then
      raise exception 'Only a venue owner, admin or manager can cancel a stocktake.' using errcode='42501';
    end if;
    new.completed_by:=null;new.completed_at:=null;
  else
    if new.completed_by is distinct from old.completed_by or new.completed_at is distinct from old.completed_at then
      raise exception 'Stocktake completion metadata is managed by the system.';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.set_stocktake_count(
  p_stocktake_id uuid,p_item_index integer,p_counted_quantity numeric
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare v_stocktake public.stocktakes%rowtype;
begin
  if auth.uid() is null or p_item_index is null or p_item_index<0 then raise exception 'invalid_stocktake_count' using errcode='22023'; end if;
  if p_counted_quantity is not null and (p_counted_quantity<0 or p_counted_quantity::text in ('NaN','Infinity','-Infinity')) then
    raise exception 'invalid_stocktake_count' using errcode='22023';
  end if;
  select * into v_stocktake from public.stocktakes where id=p_stocktake_id for update;
  if not found or not private.is_workspace_member(v_stocktake.workspace_id) then raise exception 'not_authorized' using errcode='42501'; end if;
  if v_stocktake.status<>'in_progress' then raise exception 'stocktake_is_not_in_progress'; end if;
  if p_item_index>=jsonb_array_length(v_stocktake.items) then raise exception 'stocktake_item_not_found'; end if;
  update public.stocktakes
  set items=jsonb_set(v_stocktake.items,array[p_item_index::text,'counted_quantity'],coalesce(to_jsonb(p_counted_quantity),'null'::jsonb),true)
  where id=v_stocktake.id;
  return true;
end;
$$;

create or replace function public.complete_stocktake(p_stocktake_id uuid)
returns timestamptz
language plpgsql security invoker set search_path = ''
as $$
declare v_stocktake public.stocktakes%rowtype; v_completed_at timestamptz:=clock_timestamp();
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  select * into v_stocktake from public.stocktakes where id=p_stocktake_id for update;
  if not found or not private.has_workspace_role(v_stocktake.workspace_id,array['owner','admin','manager']::text[]) then
    raise exception 'not_authorized' using errcode='42501';
  end if;
  if v_stocktake.status<>'in_progress' then raise exception 'stocktake_is_not_in_progress'; end if;
  if jsonb_array_length(v_stocktake.items)=0 or exists(
    select 1 from jsonb_array_elements(v_stocktake.items) e where nullif(e->>'counted_quantity','') is null
  ) then raise exception 'count_every_stocktake_item_first'; end if;
  update public.stocktakes set status='completed' where id=v_stocktake.id;
  return v_completed_at;
end;
$$;

revoke all on function public.set_stocktake_count(uuid,integer,numeric) from public,anon;
revoke all on function public.complete_stocktake(uuid) from public,anon;
grant execute on function public.set_stocktake_count(uuid,integer,numeric) to authenticated;
grant execute on function public.complete_stocktake(uuid) to authenticated;
