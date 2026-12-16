-- Update latest product purchase cost only after a confirmed receipt, in the same transaction as stock movements.
create or replace function public.record_purchase_order_receipt(p_order_id uuid,p_items jsonb)
returns jsonb
language plpgsql
security invoker
set search_path=''
as $$
declare
 v_order public.purchase_orders%rowtype;
 v_item jsonb;
 v_line public.purchase_order_items%rowtype;
 v_received numeric;
 v_delta numeric;
 v_issue text;
 v_notes text;
 v_credit boolean;
 v_photo text;
 v_all boolean;
 v_any boolean;
begin
 if auth.uid() is null then raise exception 'Sign in to receive a delivery'; end if;
 if jsonb_typeof(p_items) <> 'array' then raise exception 'Receipt items must be a list'; end if;
 select * into v_order from public.purchase_orders where id=p_order_id;
 if not found then raise exception 'Purchase order not found'; end if;
 if not private.has_role(v_order.workspace_id,array['owner','manager']::text[]) then raise exception 'Manager access required to confirm a delivery'; end if;
 for v_item in select value from jsonb_array_elements(p_items) loop
  select * into v_line from public.purchase_order_items where id=(v_item->>'item_id')::uuid and order_id=p_order_id and workspace_id=v_order.workspace_id for update;
  if not found then raise exception 'A receipt line does not belong to this order'; end if;
  v_received:=(v_item->>'quantity_received')::numeric;
  if v_received is null or v_received < coalesce(v_line.quantity_received,0) or v_received > v_line.quantity_ordered then
   raise exception 'Received quantity must be between the previous total and the ordered quantity';
  end if;
  v_delta:=v_received-coalesce(v_line.quantity_received,0);
  v_issue:=nullif(v_item->>'delivery_issue','');
  if v_issue is not null and v_issue not in ('short','wrong','damaged','quality','other') then raise exception 'Invalid delivery issue type'; end if;
  v_notes:=nullif(v_item->>'delivery_issue_notes','');
  v_credit:=coalesce((v_item->>'credit_note_required')::boolean,false);
  v_photo:=nullif(v_item->>'issue_photo_path','');
  if v_delta>0 then
   perform public.record_stock_movement(v_line.product_id,v_order.venue_id,'delivery',v_delta,'Received purchase order '||p_order_id::text);
   if v_line.unit_cost is not null and v_line.unit_cost>0 then
    update public.products set unit_cost=v_line.unit_cost,updated_at=now() where id=v_line.product_id and workspace_id=v_order.workspace_id;
   end if;
  end if;
  update public.purchase_order_items set quantity_received=v_received,delivery_issue=v_issue,delivery_issue_notes=v_notes,credit_note_required=v_credit,issue_photo_path=coalesce(v_photo,issue_photo_path) where id=v_line.id;
 end loop;
 select bool_and(coalesce(quantity_received,0)>=quantity_ordered),bool_or(coalesce(quantity_received,0)>0)
 into v_all,v_any from public.purchase_order_items where order_id=p_order_id;
 update public.purchase_orders set status=case when coalesce(v_all,false) then 'received' when coalesce(v_any,false) then 'part_received' else status end,received_at=case when coalesce(v_all,false) then now() else null end where id=p_order_id;
 return jsonb_build_object('received',coalesce(v_all,false),'part_received',coalesce(v_any,false) and not coalesce(v_all,false));
end;
$$;
revoke all on function public.record_purchase_order_receipt(uuid,jsonb) from public,anon;
grant execute on function public.record_purchase_order_receipt(uuid,jsonb) to authenticated;
