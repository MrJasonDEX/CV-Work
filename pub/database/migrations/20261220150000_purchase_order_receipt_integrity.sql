-- Prevent direct edits to receipts, received quantities and submitted order lines.
drop policy if exists purchase_order_receipts_insert_managers on public.purchase_order_receipts;
create policy purchase_order_receipts_insert_managers on public.purchase_order_receipts
for insert to authenticated with check (
  received_by=(select auth.uid())
  and private.has_workspace_role(workspace_id,array['owner','admin','manager']::text[])
  and coalesce(current_setting('app.purchase_order_receiving',true),'')='true'
);

create or replace function private.guard_purchase_order_header()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_line_count integer; v_all_received boolean; v_any_received boolean; v_receipts_match boolean;
begin
  if tg_op='INSERT' then
    if new.status<>'draft' or new.created_by is distinct from auth.uid()
       or not private.has_workspace_role(new.workspace_id,array['owner','admin','manager']::text[]) then
      raise exception 'Purchase orders must be created as drafts by an authorised manager.' using errcode='42501';
    end if;
    new.submitted_at:=null;new.received_at:=null;new.updated_at:=clock_timestamp();
    return new;
  end if;
  if new.workspace_id is distinct from old.workspace_id
     or new.order_number is distinct from old.order_number
     or new.supplier_name is distinct from old.supplier_name
     or new.notes is distinct from old.notes
     or new.subtotal is distinct from old.subtotal
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'Purchase order details are fixed after creation; create a new draft for changes.';
  end if;
  if old.status in ('received','cancelled') then raise exception 'A closed purchase order cannot be changed.'; end if;
  if new.status not in ('draft','submitted','part_received','received','cancelled') then raise exception 'Invalid purchase order status.'; end if;
  if new.status=old.status then
    if new.submitted_at is distinct from old.submitted_at or new.received_at is distinct from old.received_at then
      raise exception 'Purchase order timestamps are managed by the system.';
    end if;
  elsif old.status='draft' and new.status in ('submitted','cancelled') then
    if new.status='submitted' then
      select count(*) into v_line_count from public.purchase_order_lines where purchase_order_id=old.id;
      if v_line_count=0 then raise exception 'Add at least one order line before submitting.'; end if;
      new.submitted_at:=clock_timestamp();
    end if;
  elsif old.status in ('submitted','part_received') and new.status in ('part_received','received','cancelled') then
    if new.status='part_received' then
      select coalesce(bool_or(received_quantity>0),false),coalesce(bool_and(received_quantity>=quantity),false)
      into v_any_received,v_all_received from public.purchase_order_lines where purchase_order_id=old.id;
      if not v_any_received or v_all_received then raise exception 'Order cannot be marked partially received in its current state.'; end if;
    elsif new.status='received' then
      select count(*)>0 and coalesce(bool_and(l.received_quantity>=l.quantity),false)
        and coalesce(bool_and(l.received_quantity=coalesce(r.total_received,0)),false)
      into v_receipts_match
      from public.purchase_order_lines l
      left join (select purchase_order_line_id,sum(quantity) total_received from public.purchase_order_receipts group by purchase_order_line_id) r
        on r.purchase_order_line_id=l.id
      where l.purchase_order_id=old.id;
      if not coalesce(v_receipts_match,false) then raise exception 'Every order line must be fully received and supported by receipt records.'; end if;
    end if;
  else
    raise exception 'Invalid purchase order status transition from % to %.',old.status,new.status;
  end if;
  if new.status='received' then new.received_at:=clock_timestamp();
  elsif new.status='part_received' then new.received_at:=null;
  elsif new.status='cancelled' then new.received_at:=null;
  else new.received_at:=old.received_at;
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end;
$$;

drop trigger if exists trg_guard_purchase_order_header on public.purchase_orders;
create trigger trg_guard_purchase_order_header before insert or update on public.purchase_orders
for each row execute function private.guard_purchase_order_header();

create or replace function private.guard_purchase_order_line_mutations()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_order public.purchase_orders%rowtype; v_received numeric;
begin
  if tg_op='DELETE' then
    select * into v_order from public.purchase_orders where id=old.purchase_order_id for update;
    if not found or v_order.status<>'draft' then raise exception 'Only draft purchase order lines can be deleted.'; end if;
    if exists(select 1 from public.purchase_order_receipts r where r.purchase_order_line_id=old.id) then
      raise exception 'A line with receipt history cannot be deleted.';
    end if;
    return old;
  end if;
  select * into v_order from public.purchase_orders where id=new.purchase_order_id for update;
  if not found then raise exception 'Purchase order not found.'; end if;
  if new.quantity<=0 or new.unit_cost<0 or new.received_quantity<0 or new.received_quantity>new.quantity then
    raise exception 'Invalid purchase order line quantity or cost.';
  end if;
  if new.stock_item_id is not null and not exists(
    select 1 from public.stock_items si where si.id=new.stock_item_id and si.workspace_id=v_order.workspace_id
  ) then raise exception 'Linked stock item must belong to the same venue.'; end if;
  if tg_op='INSERT' then
    if v_order.status<>'draft' or new.received_quantity<>0 then
      raise exception 'Order lines can only be added to a draft with zero received quantity.';
    end if;
    return new;
  end if;
  if new.purchase_order_id is distinct from old.purchase_order_id then raise exception 'Order line cannot be moved.'; end if;
  if v_order.status='draft' then
    if new.received_quantity<>0 or exists(select 1 from public.purchase_order_receipts r where r.purchase_order_line_id=old.id) then
      raise exception 'Draft order lines cannot contain receipt history.';
    end if;
    return new;
  end if;
  if new.stock_item_id is distinct from old.stock_item_id
     or new.item_name is distinct from old.item_name
     or new.quantity is distinct from old.quantity
     or new.unit is distinct from old.unit
     or new.unit_cost is distinct from old.unit_cost then
    raise exception 'Submitted purchase order line details are immutable.';
  end if;
  select coalesce(sum(r.quantity),0) into v_received
  from public.purchase_order_receipts r where r.purchase_order_line_id=old.id;
  if new.received_quantity is distinct from v_received then
    raise exception 'Received quantity must match the receipt ledger.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_purchase_order_line_mutations on public.purchase_order_lines;
create trigger trg_guard_purchase_order_line_mutations
before insert or update or delete on public.purchase_order_lines
for each row execute function private.guard_purchase_order_line_mutations();

create or replace function private.guard_purchase_order_receipt_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_order public.purchase_orders%rowtype; v_line public.purchase_order_lines%rowtype; v_prior numeric;
begin
  if tg_op<>'INSERT' then raise exception 'Receipt history is append-only.'; end if;
  if auth.uid() is null or new.received_by is distinct from auth.uid()
     or coalesce(current_setting('app.purchase_order_receiving',true),'')<>'true' then
    raise exception 'Receipts can only be created by the delivery receiving workflow.' using errcode='42501';
  end if;
  select * into v_order from public.purchase_orders where id=new.purchase_order_id for update;
  if not found or v_order.workspace_id<>new.workspace_id or v_order.status not in ('submitted','part_received')
     or not private.has_workspace_role(v_order.workspace_id,array['owner','admin','manager']::text[]) then
    raise exception 'Purchase order is not available for receiving.' using errcode='42501';
  end if;
  select * into v_line from public.purchase_order_lines where id=new.purchase_order_line_id and purchase_order_id=new.purchase_order_id for update;
  if not found or v_line.stock_item_id is null or v_line.stock_item_id<>new.stock_item_id
     or new.unit_cost is distinct from v_line.unit_cost then
    raise exception 'Receipt does not match its purchase order line.';
  end if;
  if new.quantity is null or new.quantity<=0 then raise exception 'Receipt quantity must be greater than zero.'; end if;
  select coalesce(sum(quantity),0) into v_prior from public.purchase_order_receipts where purchase_order_line_id=v_line.id;
  if v_prior+new.quantity>v_line.quantity then raise exception 'Receipt exceeds outstanding order quantity.'; end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_purchase_order_receipt_insert on public.purchase_order_receipts;
create trigger trg_guard_purchase_order_receipt_insert
before insert or update or delete on public.purchase_order_receipts
for each row execute function private.guard_purchase_order_receipt_insert();

create or replace function public.receive_purchase_order(p_order_id uuid,p_receipts jsonb)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  v_user_id uuid:=auth.uid();v_order public.purchase_orders%rowtype;v_entry record;v_line public.purchase_order_lines%rowtype;
  v_received_total numeric:=0;v_all_received boolean;v_receipt_count integer:=0;
begin
  if v_user_id is null then raise exception 'You must be signed in to receive deliveries.'; end if;
  if jsonb_typeof(p_receipts)<>'array' or jsonb_array_length(p_receipts)=0 then raise exception 'Enter at least one delivery quantity.'; end if;
  select * into v_order from public.purchase_orders where id=p_order_id for update;
  if not found then raise exception 'Purchase order not found.'; end if;
  if not private.has_workspace_role(v_order.workspace_id,array['owner','admin','manager']::text[]) then
    raise exception 'You do not have permission to receive deliveries for this venue.' using errcode='42501';
  end if;
  if v_order.status not in ('submitted','part_received') then raise exception 'Only submitted or partially received orders can be received.'; end if;
  perform pg_catalog.set_config('app.purchase_order_receiving','true',true);
  for v_entry in select x.line_id,x.quantity from jsonb_to_recordset(p_receipts) as x(line_id uuid,quantity numeric) loop
    if v_entry.quantity is null or v_entry.quantity<=0 then raise exception 'Each received quantity must be greater than zero.'; end if;
    select * into v_line from public.purchase_order_lines where id=v_entry.line_id and purchase_order_id=p_order_id for update;
    if not found then raise exception 'An order line could not be found.'; end if;
    if v_line.stock_item_id is null then raise exception 'Link every order line to an inventory item before receiving it.'; end if;
    if v_line.received_quantity+v_entry.quantity>v_line.quantity then raise exception 'Received quantity cannot exceed the outstanding quantity for %.',v_line.item_name; end if;
    if not exists(select 1 from public.stock_items si where si.id=v_line.stock_item_id and si.workspace_id=v_order.workspace_id) then
      raise exception 'The linked stock item does not belong to this venue.';
    end if;
    insert into public.purchase_order_receipts(workspace_id,purchase_order_id,purchase_order_line_id,stock_item_id,quantity,unit_cost,received_by)
    values(v_order.workspace_id,p_order_id,v_line.id,v_line.stock_item_id,v_entry.quantity,v_line.unit_cost,v_user_id);
    insert into public.stock_movements(workspace_id,stock_item_id,movement_type,quantity,unit_cost,reason,reference,created_by)
    values(v_order.workspace_id,v_line.stock_item_id,'delivery',v_entry.quantity,v_line.unit_cost,'Purchase order delivery received',p_order_id::text,v_user_id);
    update public.purchase_order_lines set received_quantity=received_quantity+v_entry.quantity where id=v_line.id;
    v_received_total:=v_received_total+v_entry.quantity;v_receipt_count:=v_receipt_count+1;
  end loop;
  select bool_and(received_quantity>=quantity) into v_all_received from public.purchase_order_lines where purchase_order_id=p_order_id;
  update public.purchase_orders set status=case when v_all_received then 'received' else 'part_received' end where id=p_order_id;
  return jsonb_build_object('order_id',p_order_id,'receipt_lines',v_receipt_count,'received_quantity',v_received_total,
    'status',case when v_all_received then 'received' else 'part_received' end);
end;
$$;

revoke all on function public.receive_purchase_order(uuid,jsonb) from public,anon;
grant execute on function public.receive_purchase_order(uuid,jsonb) to authenticated;
