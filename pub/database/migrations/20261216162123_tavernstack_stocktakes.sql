-- TavernStack stocktake workflow
-- Applied to the hosted Supabase project as migration tavernstack_stocktakes.

drop function if exists private.complete_stocktake(uuid);

create table public.stocktakes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  reference text not null,
  status text not null default 'draft' check (status in ('draft','completed','cancelled')),
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  completed_by uuid references auth.users(id),
  completed_at timestamptz,
  unique (company_id, reference)
);
create table public.stocktake_lines (
  id uuid primary key default gen_random_uuid(),
  stocktake_id uuid not null references public.stocktakes(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  product_id uuid not null references public.stock_products(id) on delete restrict,
  expected_quantity numeric(14,3) not null default 0 check (expected_quantity >= 0),
  counted_quantity numeric(14,3) check (counted_quantity >= 0),
  counted_by uuid references auth.users(id),
  counted_at timestamptz,
  unique (stocktake_id, product_id)
);
create index stocktakes_company_venue_created_idx on public.stocktakes(company_id,venue_id,created_at desc);
create index stocktake_lines_stocktake_idx on public.stocktake_lines(stocktake_id,product_id);
alter table public.stocktakes enable row level security;
alter table public.stocktake_lines enable row level security;
create policy "Members can view venue stocktakes" on public.stocktakes for select to authenticated using (private.can_access_venue(company_id,venue_id));
create policy "Members can view stocktake lines" on public.stocktake_lines for select to authenticated using (private.can_access_venue(company_id,venue_id));
grant select on public.stocktakes, public.stocktake_lines to authenticated;

create or replace function private.create_stocktake(p_company_id uuid,p_venue_id uuid,p_notes text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_ref text;
begin
 if auth.uid() is null then raise exception 'Sign in to start a stocktake.'; end if;
 if not private.has_company_role(p_company_id,array['owner','admin','manager']) then raise exception 'You do not have permission to start a stocktake.'; end if;
 if not private.can_access_venue(p_company_id,p_venue_id) then raise exception 'You do not have access to this venue.'; end if;
 if char_length(coalesce(p_notes,''))>500 then raise exception 'Notes must be 500 characters or fewer.'; end if;
 v_ref := 'ST-' || to_char(now() at time zone 'UTC','YYMMDD-HH24MISS') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,4));
 insert into public.stocktakes(company_id,venue_id,reference,notes,created_by) values(p_company_id,p_venue_id,v_ref,nullif(trim(coalesce(p_notes,'')),''),auth.uid()) returning id into v_id;
 insert into public.stocktake_lines(stocktake_id,company_id,venue_id,product_id,expected_quantity)
 select v_id,p_company_id,p_venue_id,p.id,coalesce(vs.quantity,0) from public.stock_products p
 left join public.venue_stock vs on vs.company_id=p_company_id and vs.venue_id=p_venue_id and vs.product_id=p.id
 where p.company_id=p_company_id and p.is_active=true;
 return v_id;
end; $$;

create or replace function private.save_stocktake_count(p_stocktake_id uuid,p_product_id uuid,p_counted_quantity numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare v_company uuid; v_venue uuid; v_status text;
begin
 if auth.uid() is null then raise exception 'Sign in to enter counts.'; end if;
 select company_id,venue_id,status into v_company,v_venue,v_status from public.stocktakes where id=p_stocktake_id;
 if v_company is null or not private.can_access_venue(v_company,v_venue) then raise exception 'Stocktake not found or access denied.'; end if;
 if v_status <> 'draft' then raise exception 'This stocktake is no longer editable.'; end if;
 if p_counted_quantity is null or p_counted_quantity < 0 then raise exception 'Enter a valid count of zero or more.'; end if;
 update public.stocktake_lines set counted_quantity=p_counted_quantity,counted_by=auth.uid(),counted_at=now() where stocktake_id=p_stocktake_id and product_id=p_product_id;
 if not found then raise exception 'That item is not part of this stocktake.'; end if;
end; $$;

create or replace function private.complete_stocktake(p_stocktake_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_company uuid; v_venue uuid; v_status text; r record;
begin
 if auth.uid() is null then raise exception 'Sign in to complete a stocktake.'; end if;
 select company_id,venue_id,status into v_company,v_venue,v_status from public.stocktakes where id=p_stocktake_id for update;
 if v_company is null or not private.has_company_role(v_company,array['owner','admin','manager']) then raise exception 'Stocktake not found or you cannot complete it.'; end if;
 if not private.can_access_venue(v_company,v_venue) then raise exception 'You do not have access to this venue.'; end if;
 if v_status <> 'draft' then raise exception 'This stocktake has already been closed.'; end if;
 if exists(select 1 from public.stocktake_lines where stocktake_id=p_stocktake_id and counted_quantity is null) then raise exception 'Count every item before completing this stocktake.'; end if;
 for r in select product_id,counted_quantity,expected_quantity from public.stocktake_lines where stocktake_id=p_stocktake_id loop
  if r.counted_quantity <> r.expected_quantity then perform public.record_stock_movement(v_company,v_venue,r.product_id,'stocktake',r.counted_quantity-r.expected_quantity,'Stocktake '||p_stocktake_id::text); end if;
 end loop;
 update public.stocktakes set status='completed',completed_by=auth.uid(),completed_at=now() where id=p_stocktake_id;
end; $$;

create or replace function public.create_stocktake(p_company_id uuid,p_venue_id uuid,p_notes text default null)
returns uuid language sql security invoker set search_path = '' as $$ select private.create_stocktake(p_company_id,p_venue_id,p_notes); $$;
create or replace function public.save_stocktake_count(p_stocktake_id uuid,p_product_id uuid,p_counted_quantity numeric)
returns void language sql security invoker set search_path = '' as $$ select private.save_stocktake_count(p_stocktake_id,p_product_id,p_counted_quantity); $$;
create or replace function public.complete_stocktake(p_stocktake_id uuid)
returns void language sql security invoker set search_path = '' as $$ select private.complete_stocktake(p_stocktake_id); $$;

revoke all on function private.create_stocktake(uuid,uuid,text),private.save_stocktake_count(uuid,uuid,numeric),private.complete_stocktake(uuid) from public,anon,authenticated;
grant execute on function private.create_stocktake(uuid,uuid,text),private.save_stocktake_count(uuid,uuid,numeric),private.complete_stocktake(uuid) to authenticated;
revoke all on function public.create_stocktake(uuid,uuid,text),public.save_stocktake_count(uuid,uuid,numeric),public.complete_stocktake(uuid) from public,anon;
grant execute on function public.create_stocktake(uuid,uuid,text),public.save_stocktake_count(uuid,uuid,numeric),public.complete_stocktake(uuid) to authenticated;
