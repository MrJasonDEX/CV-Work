-- TavernStack supplier and purchasing foundation.
-- Applied to Supabase production as tavernstack_suppliers_purchase_orders.

create table if not exists public.suppliers (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 name text not null check(char_length(trim(name)) between 2 and 160),
 contact_name text, contact_email text, contact_phone text, account_number text,
 ordering_method text not null default 'email' check(ordering_method in('email','phone','whatsapp','portal')),
 ordering_email text, ordering_phone text, ordering_url text,
 delivery_days text[] not null default '{}',
 minimum_order_value numeric(12,2) not null default 0 check(minimum_order_value>=0),
 delivery_notes text, address text, is_active boolean not null default true,
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(company_id,id)
);
create table if not exists public.supplier_product_prices (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, supplier_id uuid not null, product_id uuid not null,
 supplier_product_code text, pack_description text, unit_cost_ex_vat numeric(12,4) not null check(unit_cost_ex_vat>=0),
 vat_rate numeric(5,2) not null default 20 check(vat_rate between 0 and 100),
 minimum_quantity numeric(12,3) not null default 1 check(minimum_quantity>0),
 lead_days integer not null default 0 check(lead_days between 0 and 365),
 is_active boolean not null default true, updated_by uuid not null default auth.uid() references auth.users(id),
 updated_at timestamptz not null default now(),
 foreign key(company_id,supplier_id) references public.suppliers(company_id,id) on delete cascade,
 foreign key(company_id,product_id) references public.stock_products(company_id,id) on delete cascade,
 unique(company_id,supplier_id,product_id)
);
create table if not exists public.supplier_price_history (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, supplier_id uuid not null, product_id uuid not null,
 unit_cost_ex_vat numeric(12,4) not null, vat_rate numeric(5,2) not null,
 recorded_at timestamptz not null default now(), recorded_by uuid default auth.uid(),
 foreign key(company_id,supplier_id) references public.suppliers(company_id,id) on delete cascade,
 foreign key(company_id,product_id) references public.stock_products(company_id,id) on delete cascade
);
create table if not exists public.supplier_deals (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, supplier_id uuid not null, product_id uuid,
 title text not null check(char_length(trim(title)) between 2 and 180),
 deal_type text not null check(deal_type in('buy_get_free','discount_percent','rebate_per_unit','fixed_unit_price')),
 buy_quantity numeric(12,3), free_quantity numeric(12,3), discount_percent numeric(5,2),
 rebate_per_unit numeric(12,4), fixed_unit_price numeric(12,4),
 starts_on date not null, ends_on date, notes text, is_active boolean not null default true,
 created_by uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now(),
 foreign key(company_id,supplier_id) references public.suppliers(company_id,id) on delete cascade,
 foreign key(company_id,product_id) references public.stock_products(company_id,id) on delete cascade,
 check(ends_on is null or ends_on>=starts_on),
 check(deal_type<>'buy_get_free' or (buy_quantity>0 and free_quantity>0)),
 check(deal_type<>'discount_percent' or discount_percent between 0 and 100),
 check(deal_type<>'rebate_per_unit' or rebate_per_unit>=0),
 check(deal_type<>'fixed_unit_price' or fixed_unit_price>=0)
);
create table if not exists public.purchase_orders (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null, supplier_id uuid not null,
 reference text not null, status text not null default 'draft' check(status in('draft','submitted','partially_received','received','cancelled')),
 order_date date not null default current_date, expected_delivery_date date, notes text,
 created_by uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now(), submitted_at timestamptz,
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 foreign key(company_id,supplier_id) references public.suppliers(company_id,id),
 unique(company_id,reference)
);
create table if not exists public.purchase_order_lines (
 id uuid primary key default gen_random_uuid(), company_id uuid not null,
 purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
 product_id uuid not null, ordered_quantity numeric(12,3) not null check(ordered_quantity>0),
 received_quantity numeric(12,3) not null default 0 check(received_quantity>=0),
 damaged_quantity numeric(12,3) not null default 0 check(damaged_quantity>=0),
 short_quantity numeric(12,3) not null default 0 check(short_quantity>=0),
 unit_cost_ex_vat numeric(12,4) not null check(unit_cost_ex_vat>=0),
 vat_rate numeric(5,2) not null default 20 check(vat_rate between 0 and 100),
 created_at timestamptz not null default now(),
 foreign key(company_id,product_id) references public.stock_products(company_id,id),
 unique(purchase_order_id,product_id)
);
create table if not exists public.purchase_receipts (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
 reference text not null, notes text, confirmed_by uuid not null default auth.uid() references auth.users(id),
 confirmed_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 unique(company_id,id), unique(company_id,reference)
);
create table if not exists public.purchase_receipt_lines (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, receipt_id uuid not null,
 purchase_order_line_id uuid not null references public.purchase_order_lines(id),
 accepted_quantity numeric(12,3) not null default 0 check(accepted_quantity>=0),
 damaged_quantity numeric(12,3) not null default 0 check(damaged_quantity>=0),
 short_quantity numeric(12,3) not null default 0 check(short_quantity>=0),
 wrong_item_notes text, damage_photo_path text, credit_note_required boolean not null default false,
 foreign key(company_id,receipt_id) references public.purchase_receipts(company_id,id) on delete cascade
);

create index if not exists suppliers_company_name_idx on public.suppliers(company_id,lower(name));
create index if not exists supplier_product_prices_product_idx on public.supplier_product_prices(company_id,product_id,is_active);
create index if not exists supplier_price_history_lookup_idx on public.supplier_price_history(company_id,product_id,supplier_id,recorded_at desc);
create index if not exists supplier_deals_active_idx on public.supplier_deals(company_id,supplier_id,starts_on,ends_on);
create index if not exists purchase_orders_venue_date_idx on public.purchase_orders(company_id,venue_id,order_date desc);
create index if not exists purchase_orders_supplier_date_idx on public.purchase_orders(company_id,supplier_id,order_date desc);
create index if not exists purchase_order_lines_order_idx on public.purchase_order_lines(purchase_order_id);
create index if not exists purchase_receipts_order_idx on public.purchase_receipts(purchase_order_id,confirmed_at desc);

alter table public.suppliers enable row level security;
alter table public.supplier_product_prices enable row level security;
alter table public.supplier_price_history enable row level security;
alter table public.supplier_deals enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_lines enable row level security;
alter table public.purchase_receipts enable row level security;
alter table public.purchase_receipt_lines enable row level security;

create policy "Company members read suppliers" on public.suppliers for select to authenticated using(private.is_company_member(company_id));
create policy "Managers manage suppliers" on public.suppliers for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager'])) with check(private.has_company_role(company_id,array['owner','admin','manager']));
create policy "Company members read supplier prices" on public.supplier_product_prices for select to authenticated using(private.is_company_member(company_id));
create policy "Managers manage supplier prices" on public.supplier_product_prices for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager'])) with check(private.has_company_role(company_id,array['owner','admin','manager']));
create policy "Company members read supplier price history" on public.supplier_price_history for select to authenticated using(private.is_company_member(company_id));
create policy "Company members read supplier deals" on public.supplier_deals for select to authenticated using(private.is_company_member(company_id));
create policy "Managers manage supplier deals" on public.supplier_deals for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager'])) with check(private.has_company_role(company_id,array['owner','admin','manager']));
create policy "Venue members read purchase orders" on public.purchase_orders for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers create draft purchase orders" on public.purchase_orders for insert to authenticated with check(status='draft' and private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Managers edit draft purchase orders" on public.purchase_orders for update to authenticated using(status='draft' and private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(status='draft' and private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Managers delete draft purchase orders" on public.purchase_orders for delete to authenticated using(status='draft' and private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Venue members read purchase order lines" on public.purchase_order_lines for select to authenticated using(exists(select 1 from public.purchase_orders po where po.id=purchase_order_id and po.company_id=purchase_order_lines.company_id and private.can_access_venue(po.company_id,po.venue_id)));
create policy "Managers manage draft purchase order lines" on public.purchase_order_lines for all to authenticated using(exists(select 1 from public.purchase_orders po where po.id=purchase_order_id and po.company_id=purchase_order_lines.company_id and po.status='draft' and private.has_company_role(po.company_id,array['owner','admin','manager']) and private.can_access_venue(po.company_id,po.venue_id))) with check(exists(select 1 from public.purchase_orders po where po.id=purchase_order_id and po.company_id=purchase_order_lines.company_id and po.status='draft' and private.has_company_role(po.company_id,array['owner','admin','manager']) and private.can_access_venue(po.company_id,po.venue_id)));
create policy "Venue members read purchase receipts" on public.purchase_receipts for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Venue members read receipt lines" on public.purchase_receipt_lines for select to authenticated using(exists(select 1 from public.purchase_receipts r join public.purchase_orders po on po.id=r.purchase_order_id where r.id=purchase_receipt_lines.receipt_id and r.company_id=purchase_receipt_lines.company_id and private.can_access_venue(po.company_id,po.venue_id)));

create or replace function private.track_supplier_price_change() returns trigger language plpgsql security definer set search_path='' as $function$
begin
 if tg_op='INSERT' then
  insert into public.supplier_price_history(company_id,supplier_id,product_id,unit_cost_ex_vat,vat_rate,recorded_by) values(new.company_id,new.supplier_id,new.product_id,new.unit_cost_ex_vat,new.vat_rate,auth.uid());
 elsif new.unit_cost_ex_vat is distinct from old.unit_cost_ex_vat or new.vat_rate is distinct from old.vat_rate then
  insert into public.supplier_price_history(company_id,supplier_id,product_id,unit_cost_ex_vat,vat_rate,recorded_by) values(new.company_id,new.supplier_id,new.product_id,new.unit_cost_ex_vat,new.vat_rate,auth.uid());
 end if;
 return new;
end; $function$;
drop trigger if exists supplier_price_history_track on public.supplier_product_prices;
create trigger supplier_price_history_track after insert or update of unit_cost_ex_vat,vat_rate on public.supplier_product_prices for each row execute function private.track_supplier_price_change();

create or replace function private.set_purchase_order_status(p_order_id uuid,p_status text)
returns void language plpgsql security definer set search_path='' as $function$
declare v_order public.purchase_orders%rowtype; v_role text;
begin
 if auth.uid() is null then raise exception 'Sign in to update this order.'; end if;
 select * into v_order from public.purchase_orders where id=p_order_id for update;
 if not found then raise exception 'Purchase order not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v_order.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_order.company_id,v_order.venue_id) then raise exception 'You cannot update this purchase order.'; end if;
 if p_status='submitted' and v_order.status='draft' then
  if not exists(select 1 from public.purchase_order_lines where purchase_order_id=p_order_id) then raise exception 'Add at least one product before submitting the order.'; end if;
  update public.purchase_orders set status='submitted',submitted_at=now() where id=p_order_id;
 elsif p_status='cancelled' and v_order.status in('draft','submitted','partially_received') then
  update public.purchase_orders set status='cancelled' where id=p_order_id;
 else raise exception 'That status change is not allowed.'; end if;
end; $function$;

create or replace function private.confirm_purchase_receipt(p_order_id uuid,p_lines jsonb,p_notes text default null)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v_order public.purchase_orders%rowtype; v_line jsonb; v_po_line public.purchase_order_lines%rowtype;
 v_accepted numeric(12,3); v_damaged numeric(12,3); v_short numeric(12,3); v_accounted numeric(12,3);
 v_receipt_id uuid; v_ref text; v_remaining numeric(12,3); v_role text;
begin
 if auth.uid() is null then raise exception 'Sign in to confirm a delivery.'; end if;
 if p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 then raise exception 'Add at least one delivery line.'; end if;
 select * into v_order from public.purchase_orders where id=p_order_id for update;
 if not found then raise exception 'Purchase order not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v_order.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_order.company_id,v_order.venue_id) then raise exception 'You cannot receive deliveries for this venue.'; end if;
 if v_order.status not in('submitted','partially_received') then raise exception 'Only submitted or partially received orders can be received.'; end if;
 v_ref:='GRN-'||to_char(now(),'YYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
 insert into public.purchase_receipts(company_id,venue_id,purchase_order_id,reference,notes) values(v_order.company_id,v_order.venue_id,v_order.id,v_ref,left(p_notes,1000)) returning id into v_receipt_id;
 for v_line in select value from jsonb_array_elements(p_lines) loop
  select * into v_po_line from public.purchase_order_lines where id=(v_line->>'line_id')::uuid and purchase_order_id=v_order.id for update;
  if not found then raise exception 'A delivery line does not belong to this purchase order.'; end if;
  v_accepted:=greatest(coalesce((v_line->>'accepted_quantity')::numeric,0),0);
  v_damaged:=greatest(coalesce((v_line->>'damaged_quantity')::numeric,0),0);
  v_short:=greatest(coalesce((v_line->>'short_quantity')::numeric,0),0);
  v_accounted:=v_accepted+v_damaged+v_short;
  if v_accounted<=0 then continue; end if;
  v_remaining:=v_po_line.ordered_quantity-v_po_line.received_quantity-v_po_line.damaged_quantity-v_po_line.short_quantity;
  if v_accounted>v_remaining then raise exception 'Received quantities exceed the outstanding quantity for one of the products.'; end if;
  if v_accepted>0 then
   perform public.record_stock_movement(v_order.company_id,v_order.venue_id,v_po_line.product_id,'delivery',v_accepted,'Purchase order '||v_order.reference||' · '||v_ref);
   update public.stock_products set cost_price_ex_vat=v_po_line.unit_cost_ex_vat,updated_at=now() where id=v_po_line.product_id and company_id=v_order.company_id;
  end if;
  update public.purchase_order_lines set received_quantity=received_quantity+v_accepted,damaged_quantity=damaged_quantity+v_damaged,short_quantity=short_quantity+v_short where id=v_po_line.id;
  insert into public.purchase_receipt_lines(company_id,receipt_id,purchase_order_line_id,accepted_quantity,damaged_quantity,short_quantity,wrong_item_notes,damage_photo_path,credit_note_required)
  values(v_order.company_id,v_receipt_id,v_po_line.id,v_accepted,v_damaged,v_short,left(v_line->>'wrong_item_notes',500),left(v_line->>'damage_photo_path',500),coalesce((v_line->>'credit_note_required')::boolean,false));
 end loop;
 if not exists(select 1 from public.purchase_receipt_lines where receipt_id=v_receipt_id) then raise exception 'Enter quantities for at least one line.'; end if;
 if exists(select 1 from public.purchase_order_lines where purchase_order_id=v_order.id and received_quantity+damaged_quantity+short_quantity<ordered_quantity) then
  update public.purchase_orders set status='partially_received' where id=v_order.id;
 else update public.purchase_orders set status='received' where id=v_order.id; end if;
 return v_receipt_id;
end; $function$;

revoke all on function private.track_supplier_price_change() from public,anon,authenticated;
revoke all on function private.set_purchase_order_status(uuid,text) from public,anon,authenticated;
revoke all on function private.confirm_purchase_receipt(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function private.set_purchase_order_status(uuid,text) to authenticated;
grant execute on function private.confirm_purchase_receipt(uuid,jsonb,text) to authenticated;
create or replace function public.set_purchase_order_status(p_order_id uuid,p_status text)
returns void language sql security invoker set search_path='' as $function$ select private.set_purchase_order_status(p_order_id,p_status); $function$;
create or replace function public.confirm_purchase_receipt(p_order_id uuid,p_lines jsonb,p_notes text default null)
returns uuid language sql security invoker set search_path='' as $function$ select private.confirm_purchase_receipt(p_order_id,p_lines,p_notes); $function$;
revoke all on function public.set_purchase_order_status(uuid,text) from public,anon;
revoke all on function public.confirm_purchase_receipt(uuid,jsonb,text) from public,anon;
grant execute on function public.set_purchase_order_status(uuid,text) to authenticated;
grant execute on function public.confirm_purchase_receipt(uuid,jsonb,text) to authenticated;
