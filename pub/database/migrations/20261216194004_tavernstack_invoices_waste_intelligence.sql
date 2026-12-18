-- TavernStack Phase 4: supplier invoice reconciliation and waste intelligence.
create table if not exists public.supplier_invoices(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 supplier_id uuid not null,
 purchase_order_id uuid,
 invoice_number text not null check(char_length(trim(invoice_number)) between 1 and 100),
 invoice_date date not null default current_date,
 due_date date,
 status text not null default 'recorded' check(status in('recorded','matched','variance')),
 net_total numeric(14,2) not null default 0 check(net_total>=0),
 vat_total numeric(14,2) not null default 0 check(vat_total>=0),
 gross_total numeric(14,2) not null default 0 check(gross_total>=0),
 notes text,
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 unique(company_id,supplier_id,invoice_number),
 foreign key(company_id,supplier_id) references public.suppliers(company_id,id),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 foreign key(purchase_order_id) references public.purchase_orders(id)
);
create table if not exists public.supplier_invoice_lines(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 invoice_id uuid not null references public.supplier_invoices(id) on delete cascade,
 purchase_order_line_id uuid references public.purchase_order_lines(id),
 product_id uuid,
 description text not null,
 invoice_quantity numeric(14,3) not null check(invoice_quantity>=0),
 unit_cost_ex_vat numeric(14,4) not null check(unit_cost_ex_vat>=0),
 vat_rate numeric(5,2) not null default 20 check(vat_rate between 0 and 100),
 line_total_ex_vat numeric(14,2) not null default 0,
 expected_unit_cost_ex_vat numeric(14,4),
 variance_ex_vat numeric(14,2) not null default 0,
 status text not null default 'unmatched' check(status in('matched','price_difference','unexpected')),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 foreign key(company_id,product_id) references public.stock_products(company_id,id)
);
create table if not exists public.waste_records(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 product_id uuid not null,
 quantity numeric(14,3) not null check(quantity>0),
 reason text not null check(reason in('spillage','out_of_date','returned','breakage','other')),
 cost_price_ex_vat numeric(14,4) not null default 0,
 value_ex_vat numeric(14,2) not null default 0,
 notes text,
 photo_path text,
 recorded_by uuid not null default auth.uid() references auth.users(id),
 recorded_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 foreign key(company_id,product_id) references public.stock_products(company_id,id)
);
create index if not exists supplier_invoices_venue_date_idx on public.supplier_invoices(company_id,venue_id,invoice_date desc);
create index if not exists supplier_invoice_lines_invoice_idx on public.supplier_invoice_lines(company_id,invoice_id);
create index if not exists waste_records_venue_date_idx on public.waste_records(company_id,venue_id,recorded_at desc);
create index if not exists waste_records_product_date_idx on public.waste_records(company_id,venue_id,product_id,recorded_at desc);
alter table public.supplier_invoices enable row level security;
alter table public.supplier_invoice_lines enable row level security;
alter table public.waste_records enable row level security;
revoke all on public.supplier_invoices,public.supplier_invoice_lines,public.waste_records from anon,authenticated;
grant select on public.supplier_invoices,public.supplier_invoice_lines,public.waste_records to authenticated;
create policy "Venue members read supplier invoices" on public.supplier_invoices for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Venue members read supplier invoice lines" on public.supplier_invoice_lines for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Venue members read waste records" on public.waste_records for select to authenticated using(private.can_access_venue(company_id,venue_id));

create or replace function private.save_supplier_invoice(p_invoice jsonb,p_lines jsonb)
returns uuid language plpgsql security definer set search_path='' as $function$
declare
 v_user uuid:=auth.uid();v_company uuid;v_venue uuid;v_supplier uuid;v_order uuid;v_invoice uuid;
 v_role text;v_number text;v_line jsonb;v_po_line public.purchase_order_lines%rowtype;
 v_product uuid;v_po_line_id uuid;v_qty numeric;v_cost numeric;v_vat numeric;v_expected numeric;
 v_net numeric:=0;v_vat_total numeric:=0;v_variance boolean:=false;v_linked integer:=0;v_order_lines integer:=0;
 v_description text;v_line_status text;
begin
 if v_user is null then raise exception 'Sign in to record an invoice.'; end if;
 if p_invoice is null or jsonb_typeof(p_invoice)<>'object' or p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 then raise exception 'Enter invoice details and at least one line.'; end if;
 v_company:=(p_invoice->>'company_id')::uuid;v_venue:=(p_invoice->>'venue_id')::uuid;v_supplier:=(p_invoice->>'supplier_id')::uuid;v_order:=nullif(p_invoice->>'purchase_order_id','')::uuid;v_number:=trim(coalesce(p_invoice->>'invoice_number',''));
 if char_length(v_number)<1 or char_length(v_number)>100 then raise exception 'Enter a valid invoice number.'; end if;
 select role into v_role from public.company_memberships where company_id=v_company and user_id=v_user and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_company,v_venue) then raise exception 'You cannot record supplier invoices for this venue.'; end if;
 if not exists(select 1 from public.suppliers where id=v_supplier and company_id=v_company and is_active) then raise exception 'Choose an active supplier from this company.'; end if;
 if v_order is not null and not exists(select 1 from public.purchase_orders where id=v_order and company_id=v_company and venue_id=v_venue and supplier_id=v_supplier) then raise exception 'The selected purchase order does not match this venue and supplier.'; end if;
 insert into public.supplier_invoices(company_id,venue_id,supplier_id,purchase_order_id,invoice_number,invoice_date,due_date,notes,created_by)
 values(v_company,v_venue,v_supplier,v_order,v_number,coalesce(nullif(p_invoice->>'invoice_date','')::date,current_date),nullif(p_invoice->>'due_date','')::date,left(p_invoice->>'notes',1000),v_user)
 returning id into v_invoice;
 if v_order is not null then select count(*) into v_order_lines from public.purchase_order_lines where purchase_order_id=v_order; end if;
 for v_line in select value from jsonb_array_elements(p_lines) loop
  v_po_line_id:=nullif(v_line->>'purchase_order_line_id','')::uuid;
  v_product:=nullif(v_line->>'product_id','')::uuid;
  v_qty:=greatest(coalesce((v_line->>'quantity')::numeric,0),0);
  v_cost:=greatest(coalesce((v_line->>'unit_cost_ex_vat')::numeric,0),0);
  v_vat:=coalesce((v_line->>'vat_rate')::numeric,20);
  v_description:=left(trim(coalesce(v_line->>'description','')),200);
  if v_qty<=0 or v_description='' then raise exception 'Each invoice line needs a description and quantity greater than zero.'; end if;
  if v_po_line_id is not null then
   select * into v_po_line from public.purchase_order_lines where id=v_po_line_id and purchase_order_id=v_order for update;
   if not found then raise exception 'An invoice line is not part of the selected purchase order.'; end if;
   v_product:=v_po_line.product_id;v_expected:=v_po_line.unit_cost_ex_vat;v_linked:=v_linked+1;
   v_line_status:=case when abs(v_cost-v_expected)>0.01 then 'price_difference' else 'matched' end;
   if v_line_status='price_difference' then v_variance:=true; end if;
  else
   v_expected:=null;v_line_status:='unexpected';v_variance:=true;
  end if;
  v_net:=v_net+round(v_qty*v_cost,2);v_vat_total:=v_vat_total+round(v_qty*v_cost*v_vat/100,2);
  insert into public.supplier_invoice_lines(company_id,venue_id,invoice_id,purchase_order_line_id,product_id,description,invoice_quantity,unit_cost_ex_vat,vat_rate,line_total_ex_vat,expected_unit_cost_ex_vat,variance_ex_vat,status)
  values(v_company,v_venue,v_invoice,v_po_line_id,v_product,v_description,v_qty,v_cost,v_vat,round(v_qty*v_cost,2),v_expected,case when v_expected is null then 0 else round(v_qty*(v_cost-v_expected),2) end,v_line_status);
 end loop;
 if v_order is not null and v_linked<v_order_lines then v_variance:=true; end if;
 update public.supplier_invoices set net_total=v_net,vat_total=v_vat_total,gross_total=v_net+v_vat_total,status=case when v_variance then 'variance' when v_order is not null then 'matched' else 'recorded' end where id=v_invoice;
 return v_invoice;
end; $function$;

create or replace function public.save_supplier_invoice(p_invoice jsonb,p_lines jsonb)
returns uuid language sql security invoker set search_path='' as $function$ select private.save_supplier_invoice(p_invoice,p_lines); $function$;

create or replace function private.record_waste(p_record jsonb)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v_user uuid:=auth.uid();v_company uuid;v_venue uuid;v_product uuid;v_quantity numeric;v_reason text;v_cost numeric;v_id uuid;v_role text;v_note text;v_photo text;
begin
 if v_user is null then raise exception 'Sign in to record wastage.'; end if;
 v_company:=(p_record->>'company_id')::uuid;v_venue:=(p_record->>'venue_id')::uuid;v_product:=(p_record->>'product_id')::uuid;
 v_quantity:=coalesce((p_record->>'quantity')::numeric,0);v_reason:=coalesce(p_record->>'reason','');v_note:=left(trim(p_record->>'notes'),500);v_photo:=left(p_record->>'photo_path',500);
 if v_quantity<=0 then raise exception 'Enter a quantity greater than zero.'; end if;
 if v_reason not in('spillage','out_of_date','returned','breakage','other') then raise exception 'Choose a wastage reason.'; end if;
 select role into v_role from public.company_memberships where company_id=v_company and user_id=v_user and status='active';
 if v_role not in('owner','admin','manager','staff') or not private.can_access_venue(v_company,v_venue) then raise exception 'You cannot record wastage for this venue.'; end if;
 select cost_price_ex_vat into v_cost from public.stock_products where id=v_product and company_id=v_company and is_active;
 if not found then raise exception 'Choose an active stock product.'; end if;
 perform public.record_stock_movement(v_company,v_venue,v_product,'wastage',-v_quantity,'Wastage: '||v_reason||case when v_note is not null and v_note<>'' then ' · '||v_note else '' end);
 insert into public.waste_records(company_id,venue_id,product_id,quantity,reason,cost_price_ex_vat,value_ex_vat,notes,photo_path,recorded_by)
 values(v_company,v_venue,v_product,v_quantity,v_reason,coalesce(v_cost,0),round(v_quantity*coalesce(v_cost,0),2),nullif(v_note,''),nullif(v_photo,''),v_user) returning id into v_id;
 return v_id;
end; $function$;

create or replace function public.record_waste(p_record jsonb)
returns uuid language sql security invoker set search_path='' as $function$ select private.record_waste(p_record); $function$;

revoke all on function private.save_supplier_invoice(jsonb,jsonb) from public,anon,authenticated;
revoke all on function private.record_waste(jsonb) from public,anon,authenticated;
grant execute on function private.save_supplier_invoice(jsonb,jsonb) to authenticated;
grant execute on function private.record_waste(jsonb) to authenticated;
revoke all on function public.save_supplier_invoice(jsonb,jsonb) from public,anon;
revoke all on function public.record_waste(jsonb) from public,anon;
grant execute on function public.save_supplier_invoice(jsonb,jsonb) to authenticated;
grant execute on function public.record_waste(jsonb) to authenticated;

-- Reuse the existing private delivery-evidence bucket; waste images are isolated in the third path segment.
create policy "Venue staff upload waste evidence" on storage.objects for insert to authenticated
 with check(bucket_id='tavernstack-delivery-evidence' and (storage.foldername(name))[3]='waste'
 and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
 and private.has_company_role(((storage.foldername(name))[1])::uuid,array['owner','admin','manager','staff'])
 and private.can_access_venue(((storage.foldername(name))[1])::uuid,((storage.foldername(name))[2])::uuid));
create policy "Venue staff read waste evidence" on storage.objects for select to authenticated
 using(bucket_id='tavernstack-delivery-evidence' and (storage.foldername(name))[3]='waste'
 and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
 and private.has_company_role(((storage.foldername(name))[1])::uuid,array['owner','admin','manager','staff'])
 and private.can_access_venue(((storage.foldername(name))[1])::uuid,((storage.foldername(name))[2])::uuid));
