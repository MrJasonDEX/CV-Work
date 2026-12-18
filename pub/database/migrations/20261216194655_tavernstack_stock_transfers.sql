-- TavernStack Phase 5: inter-venue stock transfers.
create table if not exists public.stock_transfers(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 from_venue_id uuid not null,
 to_venue_id uuid not null,
 reference text not null,
 status text not null default 'draft' check(status in('draft','sent','received','cancelled')),
 notes text,
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 sent_at timestamptz,
 received_by uuid references auth.users(id),
 received_at timestamptz,
 unique(company_id,id),
 unique(company_id,reference),
 foreign key(company_id,from_venue_id) references public.venues(company_id,id),
 foreign key(company_id,to_venue_id) references public.venues(company_id,id),
 check(from_venue_id<>to_venue_id)
);
create table if not exists public.stock_transfer_lines(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 transfer_id uuid not null,
 product_id uuid not null,
 sent_quantity numeric(14,3) not null check(sent_quantity>0),
 received_quantity numeric(14,3) not null default 0 check(received_quantity>=0),
 damaged_quantity numeric(14,3) not null default 0 check(damaged_quantity>=0),
 short_quantity numeric(14,3) not null default 0 check(short_quantity>=0),
 unit_cost_ex_vat numeric(14,4) not null default 0 check(unit_cost_ex_vat>=0),
 receiving_notes text,
 created_at timestamptz not null default now(),
 foreign key(company_id,transfer_id) references public.stock_transfers(company_id,id) on delete cascade,
 foreign key(company_id,product_id) references public.stock_products(company_id,id),
 unique(transfer_id,product_id),
 check(received_quantity+damaged_quantity+short_quantity<=sent_quantity)
);
create index if not exists stock_transfers_from_venue_idx on public.stock_transfers(company_id,from_venue_id,created_at desc);
create index if not exists stock_transfers_to_venue_idx on public.stock_transfers(company_id,to_venue_id,created_at desc);
create index if not exists stock_transfer_lines_transfer_idx on public.stock_transfer_lines(company_id,transfer_id);
alter table public.stock_transfers enable row level security;
alter table public.stock_transfer_lines enable row level security;
revoke all on public.stock_transfers,public.stock_transfer_lines from anon,authenticated;
grant select on public.stock_transfers,public.stock_transfer_lines to authenticated;
create policy "Members read transfers for accessible venues" on public.stock_transfers
 for select to authenticated using(private.can_access_venue(company_id,from_venue_id) or private.can_access_venue(company_id,to_venue_id));
create policy "Members read transfer lines for accessible venues" on public.stock_transfer_lines
 for select to authenticated using(exists(select 1 from public.stock_transfers t where t.id=stock_transfer_lines.transfer_id and t.company_id=stock_transfer_lines.company_id
  and (private.can_access_venue(t.company_id,t.from_venue_id) or private.can_access_venue(t.company_id,t.to_venue_id))));

create or replace function private.create_stock_transfer(p_company_id uuid,p_from_venue_id uuid,p_to_venue_id uuid,p_lines jsonb,p_notes text default null)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v_user uuid:=auth.uid();v_role text;v_id uuid;v_reference text;v_item jsonb;v_product uuid;v_quantity numeric;v_cost numeric;
begin
 if v_user is null then raise exception 'Sign in to create a transfer.'; end if;
 if p_from_venue_id=p_to_venue_id then raise exception 'Choose two different venues.'; end if;
 if p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 then raise exception 'Add at least one stock item.'; end if;
 select role into v_role from public.company_memberships where company_id=p_company_id and user_id=v_user and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(p_company_id,p_from_venue_id) then raise exception 'You cannot send stock from this venue.'; end if;
 if not exists(select 1 from public.venues where id=p_to_venue_id and company_id=p_company_id and status='active') then raise exception 'Choose an active destination venue in this company.'; end if;
 v_reference:='TRF-'||to_char(now(),'YYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
 insert into public.stock_transfers(company_id,from_venue_id,to_venue_id,reference,notes,created_by)
 values(p_company_id,p_from_venue_id,p_to_venue_id,v_reference,left(p_notes,1000),v_user) returning id into v_id;
 for v_item in select value from jsonb_array_elements(p_lines) loop
  v_product:=(v_item->>'product_id')::uuid;v_quantity:=coalesce((v_item->>'quantity')::numeric,0);
  if v_quantity<=0 then raise exception 'Transfer quantities must be greater than zero.'; end if;
  select cost_price_ex_vat into v_cost from public.stock_products where id=v_product and company_id=p_company_id and is_active;
  if not found then raise exception 'One of the selected products is unavailable.'; end if;
  if exists(select 1 from public.stock_transfer_lines where transfer_id=v_id and product_id=v_product) then raise exception 'A product can only appear once on a transfer.'; end if;
  if coalesce((select quantity from public.venue_stock where company_id=p_company_id and venue_id=p_from_venue_id and product_id=v_product),0)<v_quantity then raise exception 'There is not enough stock available for one of the transfer quantities.'; end if;
  insert into public.stock_transfer_lines(company_id,transfer_id,product_id,sent_quantity,unit_cost_ex_vat)
  values(p_company_id,v_id,v_product,v_quantity,coalesce(v_cost,0));
 end loop;
 return v_id;
end; $function$;

create or replace function private.send_stock_transfer(p_transfer_id uuid)
returns void language plpgsql security definer set search_path='' as $function$
declare v_transfer public.stock_transfers%rowtype;v_role text;v_line record;v_available numeric;
begin
 if auth.uid() is null then raise exception 'Sign in to send a transfer.'; end if;
 select * into v_transfer from public.stock_transfers where id=p_transfer_id for update;
 if not found then raise exception 'Transfer not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v_transfer.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_transfer.company_id,v_transfer.from_venue_id) then raise exception 'You cannot send stock from this venue.'; end if;
 if v_transfer.status<>'draft' then raise exception 'Only draft transfers can be sent.'; end if;
 for v_line in select * from public.stock_transfer_lines where transfer_id=p_transfer_id for update loop
  select quantity into v_available from public.venue_stock where company_id=v_transfer.company_id and venue_id=v_transfer.from_venue_id and product_id=v_line.product_id for update;
  if coalesce(v_available,0)<v_line.sent_quantity then raise exception 'Stock has changed. There is no longer enough stock to send this transfer.'; end if;
  update public.stock_transfer_lines l set unit_cost_ex_vat=coalesce(p.cost_price_ex_vat,l.unit_cost_ex_vat)
   from public.stock_products p where l.id=v_line.id and p.id=l.product_id and p.company_id=l.company_id;
 end loop;
 update public.stock_transfers set status='sent',sent_at=now() where id=p_transfer_id;
end; $function$;

create or replace function private.cancel_stock_transfer(p_transfer_id uuid)
returns void language plpgsql security definer set search_path='' as $function$
declare v_transfer public.stock_transfers%rowtype;v_role text;
begin
 if auth.uid() is null then raise exception 'Sign in to cancel a transfer.'; end if;
 select * into v_transfer from public.stock_transfers where id=p_transfer_id for update;
 if not found then raise exception 'Transfer not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v_transfer.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_transfer.company_id,v_transfer.from_venue_id) then raise exception 'You cannot cancel this transfer.'; end if;
 if v_transfer.status not in('draft','sent') then raise exception 'Only draft or sent transfers can be cancelled.'; end if;
 update public.stock_transfers set status='cancelled' where id=p_transfer_id;
end; $function$;

create or replace function private.receive_stock_transfer(p_transfer_id uuid,p_lines jsonb)
returns void language plpgsql security definer set search_path='' as $function$
declare v_transfer public.stock_transfers%rowtype;v_role text;v_line public.stock_transfer_lines%rowtype;v_item jsonb;
 v_received numeric;v_damaged numeric;v_short numeric;v_source numeric;v_destination numeric;v_notes text;v_count integer:=0;v_expected integer;v_seen uuid[]:=array[]::uuid[];
begin
 if auth.uid() is null then raise exception 'Sign in to receive a transfer.'; end if;
 if p_lines is null or jsonb_typeof(p_lines)<>'array' then raise exception 'Enter the quantities received.'; end if;
 select * into v_transfer from public.stock_transfers where id=p_transfer_id for update;
 if not found then raise exception 'Transfer not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v_transfer.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_transfer.company_id,v_transfer.to_venue_id) then raise exception 'You cannot receive stock at this venue.'; end if;
 if v_transfer.status<>'sent' then raise exception 'Only sent transfers can be received.'; end if;
 select count(*) into v_expected from public.stock_transfer_lines where transfer_id=p_transfer_id;
 if jsonb_array_length(p_lines)<>v_expected then raise exception 'Check every transfer line before confirming receipt.'; end if;
 for v_item in select value from jsonb_array_elements(p_lines) loop
  select * into v_line from public.stock_transfer_lines where id=(v_item->>'line_id')::uuid and transfer_id=p_transfer_id for update;
  if not found then raise exception 'A receiving line does not belong to this transfer.'; end if;
  if v_line.id=any(v_seen) then raise exception 'A transfer line can only be confirmed once.'; end if;
  v_seen:=array_append(v_seen,v_line.id);
  v_received:=greatest(coalesce((v_item->>'received_quantity')::numeric,0),0);
  v_damaged:=greatest(coalesce((v_item->>'damaged_quantity')::numeric,0),0);
  v_short:=v_line.sent_quantity-v_received-v_damaged;
  v_notes:=left(trim(v_item->>'notes'),500);
  if v_received+v_damaged>v_line.sent_quantity then raise exception 'Received and damaged quantities cannot exceed the sent quantity.'; end if;
  insert into public.venue_stock(company_id,venue_id,product_id,quantity) values(v_transfer.company_id,v_transfer.from_venue_id,v_line.product_id,0) on conflict(venue_id,product_id) do nothing;
  select quantity into v_source from public.venue_stock where company_id=v_transfer.company_id and venue_id=v_transfer.from_venue_id and product_id=v_line.product_id for update;
  if coalesce(v_source,0)<v_line.sent_quantity then raise exception 'Source stock has changed and no longer covers the transfer. Reconcile stock before receiving.'; end if;
  update public.venue_stock set quantity=v_source-v_line.sent_quantity,updated_at=now() where company_id=v_transfer.company_id and venue_id=v_transfer.from_venue_id and product_id=v_line.product_id;
  insert into public.stock_movements(company_id,venue_id,product_id,movement_type,quantity_change,quantity_after,note,created_by)
  values(v_transfer.company_id,v_transfer.from_venue_id,v_line.product_id,'transfer_out',-v_line.sent_quantity,v_source-v_line.sent_quantity,'Transfer '||v_transfer.reference,auth.uid());
  insert into public.venue_stock(company_id,venue_id,product_id,quantity) values(v_transfer.company_id,v_transfer.to_venue_id,v_line.product_id,0) on conflict(venue_id,product_id) do nothing;
  select quantity into v_destination from public.venue_stock where company_id=v_transfer.company_id and venue_id=v_transfer.to_venue_id and product_id=v_line.product_id for update;
  update public.venue_stock set quantity=v_destination+v_received,updated_at=now() where company_id=v_transfer.company_id and venue_id=v_transfer.to_venue_id and product_id=v_line.product_id;
  if v_received>0 then
   insert into public.stock_movements(company_id,venue_id,product_id,movement_type,quantity_change,quantity_after,note,created_by)
   values(v_transfer.company_id,v_transfer.to_venue_id,v_line.product_id,'transfer_in',v_received,v_destination+v_received,'Transfer '||v_transfer.reference,auth.uid());
  end if;
  update public.stock_transfer_lines set received_quantity=v_received,damaged_quantity=v_damaged,short_quantity=v_short,receiving_notes=v_notes where id=v_line.id;
  v_count:=v_count+1;
 end loop;
 if v_count<>v_expected then raise exception 'Every transfer line must be confirmed exactly once.'; end if;
 update public.stock_transfers set status='received',received_by=auth.uid(),received_at=now() where id=p_transfer_id;
end; $function$;

create or replace function public.create_stock_transfer(p_company_id uuid,p_from_venue_id uuid,p_to_venue_id uuid,p_lines jsonb,p_notes text default null)
returns uuid language sql security invoker set search_path='' as $function$ select private.create_stock_transfer(p_company_id,p_from_venue_id,p_to_venue_id,p_lines,p_notes); $function$;
create or replace function public.send_stock_transfer(p_transfer_id uuid)
returns void language sql security invoker set search_path='' as $function$ select private.send_stock_transfer(p_transfer_id); $function$;
create or replace function public.cancel_stock_transfer(p_transfer_id uuid)
returns void language sql security invoker set search_path='' as $function$ select private.cancel_stock_transfer(p_transfer_id); $function$;
create or replace function public.receive_stock_transfer(p_transfer_id uuid,p_lines jsonb)
returns void language sql security invoker set search_path='' as $function$ select private.receive_stock_transfer(p_transfer_id,p_lines); $function$;
revoke all on function private.create_stock_transfer(uuid,uuid,uuid,jsonb,text) from public,anon,authenticated;
revoke all on function private.send_stock_transfer(uuid) from public,anon,authenticated;
revoke all on function private.cancel_stock_transfer(uuid) from public,anon,authenticated;
revoke all on function private.receive_stock_transfer(uuid,jsonb) from public,anon,authenticated;
grant execute on function private.create_stock_transfer(uuid,uuid,uuid,jsonb,text) to authenticated;
grant execute on function private.send_stock_transfer(uuid) to authenticated;
grant execute on function private.cancel_stock_transfer(uuid) to authenticated;
grant execute on function private.receive_stock_transfer(uuid,jsonb) to authenticated;
revoke all on function public.create_stock_transfer(uuid,uuid,uuid,jsonb,text) from public,anon;
revoke all on function public.send_stock_transfer(uuid) from public,anon;
revoke all on function public.cancel_stock_transfer(uuid) from public,anon;
revoke all on function public.receive_stock_transfer(uuid,jsonb) from public,anon;
grant execute on function public.create_stock_transfer(uuid,uuid,uuid,jsonb,text) to authenticated;
grant execute on function public.send_stock_transfer(uuid) to authenticated;
grant execute on function public.cancel_stock_transfer(uuid) to authenticated;
grant execute on function public.receive_stock_transfer(uuid,jsonb) to authenticated;
