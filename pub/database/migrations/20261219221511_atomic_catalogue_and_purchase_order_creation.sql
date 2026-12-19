-- Atomic catalogue and purchase-order creation. Mirrors migration 20261219221511.
create or replace function public.import_stock_catalogue(p_workspace_id uuid,p_products jsonb)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_product jsonb; v_name text; v_category text; v_unit text; v_par numeric; v_cost numeric; v_count integer:=0;
begin
  if auth.uid() is null or not private.has_workspace_role(p_workspace_id,array['owner','admin','manager']::text[]) then raise exception 'not_authorized' using errcode='42501'; end if;
  if p_products is null or jsonb_typeof(p_products)<>'array' or jsonb_array_length(p_products)=0 or jsonb_array_length(p_products)>500 then raise exception 'invalid_catalogue_import' using errcode='22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_workspace_id::text,7222));
  if exists(select 1 from jsonb_array_elements(p_products) e group by pg_catalog.lower(pg_catalog.btrim(e->>'name')) having count(*)>1) then raise exception 'duplicate_names_in_catalogue_import' using errcode='22023'; end if;
  for v_product in select value from jsonb_array_elements(p_products) loop
    v_name:=pg_catalog.btrim(v_product->>'name'); v_category:=coalesce(nullif(pg_catalog.btrim(v_product->>'category'),''),'Uncategorised'); v_unit:=coalesce(nullif(pg_catalog.btrim(v_product->>'unit'),''),'each');
    begin v_par:=coalesce(nullif(v_product->>'par_level','')::numeric,0); v_cost:=coalesce(nullif(v_product->>'unit_cost','')::numeric,0);
    exception when others then raise exception 'invalid_catalogue_numbers' using errcode='22023'; end;
    if v_name is null or pg_catalog.length(v_name)>160 or pg_catalog.length(v_category)>100 or pg_catalog.length(v_unit)>40 or v_par<0 or v_cost<0
      or v_par::text in ('NaN','Infinity','-Infinity') or v_cost::text in ('NaN','Infinity','-Infinity') then raise exception 'invalid_catalogue_product' using errcode='22023'; end if;
    if exists(select 1 from public.stock_items si where si.workspace_id=p_workspace_id and si.is_active and pg_catalog.lower(pg_catalog.btrim(si.name))=pg_catalog.lower(v_name)) then raise exception 'catalogue_item_already_exists: %',v_name using errcode='23505'; end if;
    insert into public.stock_items(workspace_id,name,category,unit,current_quantity,par_level,unit_cost,created_by) values(p_workspace_id,v_name,v_category,v_unit,0,v_par,v_cost,auth.uid());
    v_count:=v_count+1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.import_stock_catalogue(uuid,jsonb) from public,anon;
grant execute on function public.import_stock_catalogue(uuid,jsonb) to authenticated;

create or replace function public.create_purchase_order(p_workspace_id uuid,p_order_number text,p_supplier_name text,p_notes text,p_lines jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_order_id uuid; v_line jsonb; v_item_id uuid; v_item_name text; v_quantity numeric; v_unit text; v_unit_cost numeric; v_subtotal numeric:=0; v_count integer:=0;
begin
  if auth.uid() is null or not private.has_workspace_role(p_workspace_id,array['owner','admin','manager']::text[]) then raise exception 'not_authorized' using errcode='42501'; end if;
  if p_order_number is null or pg_catalog.length(pg_catalog.btrim(p_order_number)) not between 1 and 80 or p_supplier_name is null or pg_catalog.length(pg_catalog.btrim(p_supplier_name)) not between 1 and 160
    or pg_catalog.length(coalesce(p_notes,''))>4000 or p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 or jsonb_array_length(p_lines)>200 then raise exception 'invalid_purchase_order' using errcode='22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_workspace_id::text,7223));
  for v_line in select value from jsonb_array_elements(p_lines) loop
    v_item_name:=pg_catalog.btrim(v_line->>'item_name'); v_unit:=coalesce(nullif(pg_catalog.btrim(v_line->>'unit'),''),'each');
    begin v_quantity:=(v_line->>'quantity')::numeric; v_unit_cost:=coalesce(nullif(v_line->>'unit_cost','')::numeric,0); v_item_id:=nullif(v_line->>'stock_item_id','')::uuid;
    exception when others then raise exception 'invalid_purchase_order_line' using errcode='22023'; end;
    if v_item_name is null or pg_catalog.length(v_item_name)>160 or pg_catalog.length(v_unit)>40 or v_quantity<=0 or v_unit_cost<0
      or v_quantity::text in ('NaN','Infinity','-Infinity') or v_unit_cost::text in ('NaN','Infinity','-Infinity') then raise exception 'invalid_purchase_order_line' using errcode='22023'; end if;
    if v_item_id is not null and not exists(select 1 from public.stock_items si where si.id=v_item_id and si.workspace_id=p_workspace_id and si.is_active) then raise exception 'order_stock_item_must_belong_to_venue' using errcode='22023'; end if;
    v_subtotal:=v_subtotal+(v_quantity*v_unit_cost); v_count:=v_count+1;
  end loop;
  insert into public.purchase_orders(workspace_id,order_number,supplier_name,notes,subtotal,created_by)
  values(p_workspace_id,pg_catalog.btrim(p_order_number),pg_catalog.btrim(p_supplier_name),nullif(pg_catalog.btrim(p_notes),''),v_subtotal,auth.uid()) returning id into v_order_id;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    insert into public.purchase_order_lines(purchase_order_id,stock_item_id,item_name,quantity,unit,unit_cost,line_total)
    values(v_order_id,nullif(v_line->>'stock_item_id','')::uuid,pg_catalog.btrim(v_line->>'item_name'),(v_line->>'quantity')::numeric,
      coalesce(nullif(pg_catalog.btrim(v_line->>'unit'),''),'each'),coalesce(nullif(v_line->>'unit_cost','')::numeric,0),
      (v_line->>'quantity')::numeric*coalesce(nullif(v_line->>'unit_cost','')::numeric,0));
  end loop;
  return v_order_id;
end;
$$;
revoke all on function public.create_purchase_order(uuid,text,text,text,jsonb) from public,anon;
grant execute on function public.create_purchase_order(uuid,text,text,text,jsonb) to authenticated;
