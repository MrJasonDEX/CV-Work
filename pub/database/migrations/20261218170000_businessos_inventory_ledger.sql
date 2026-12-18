-- BusinessOS universal product catalogue and auditable stock ledger.
create table if not exists public.business_products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  venue_id uuid,
  sku text,
  name text not null check(char_length(trim(name)) between 1 and 180),
  category text not null default 'general',
  item_type text not null default 'stock' check(item_type in ('stock','part','accessory','service','non_stock')),
  quantity_on_hand numeric(14,3) not null default 0 check(quantity_on_hand >= 0),
  reorder_level numeric(14,3) not null default 0 check(reorder_level >= 0),
  unit text not null default 'each',
  unit_cost numeric(12,2) check(unit_cost is null or unit_cost >= 0),
  sale_price numeric(12,2) check(sale_price is null or sale_price >= 0),
  active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,id),
  foreign key(company_id,venue_id) references public.venues(company_id,id) on delete set null (venue_id)
);
create unique index if not exists business_products_company_sku_unique on public.business_products(company_id,lower(sku)) where sku is not null and trim(sku)<>'';
create index if not exists business_products_company_name_idx on public.business_products(company_id,name) where active=true;
create index if not exists business_products_low_stock_idx on public.business_products(company_id,quantity_on_hand,reorder_level) where active=true;

create table if not exists public.business_stock_movements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  product_id uuid not null,
  venue_id uuid,
  movement_type text not null check(movement_type in ('opening','received','sold','used_on_job','returned','adjustment','write_off')),
  quantity_change numeric(14,3) not null check(quantity_change<>0),
  quantity_after numeric(14,3) not null check(quantity_after>=0),
  reference text,
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(company_id,product_id) references public.business_products(company_id,id) on delete cascade,
  foreign key(company_id,venue_id) references public.venues(company_id,id) on delete set null (venue_id)
);
create index if not exists business_stock_movements_product_idx on public.business_stock_movements(company_id,product_id,created_at desc);

alter table public.business_products enable row level security;
alter table public.business_stock_movements enable row level security;
grant select,insert,update,delete on public.business_products to authenticated;
grant select on public.business_stock_movements to authenticated;

drop policy if exists "Company members access business products" on public.business_products;
create policy "Company members access business products" on public.business_products
for select to authenticated using(private.is_company_member(company_id) and (venue_id is null or private.can_access_venue(company_id,venue_id)));
drop policy if exists "Company members create business products" on public.business_products;
create policy "Company members create business products" on public.business_products
for insert to authenticated with check(private.is_company_member(company_id) and created_by=(select auth.uid()) and (venue_id is null or private.can_access_venue(company_id,venue_id)));
drop policy if exists "Managers update business products" on public.business_products;
create policy "Managers update business products" on public.business_products
for update to authenticated using(private.has_company_role(company_id,array['owner','admin','manager'])) with check(private.has_company_role(company_id,array['owner','admin','manager']) and (venue_id is null or private.can_access_venue(company_id,venue_id)));
drop policy if exists "Managers delete business products" on public.business_products;
create policy "Managers delete business products" on public.business_products
for delete to authenticated using(private.has_company_role(company_id,array['owner','admin']));

drop policy if exists "Company members view stock movement ledger" on public.business_stock_movements;
create policy "Company members view stock movement ledger" on public.business_stock_movements
for select to authenticated using(private.is_company_member(company_id) and (venue_id is null or private.can_access_venue(company_id,venue_id)));

create or replace function public.adjust_business_stock(
  p_company_id uuid,
  p_product_id uuid,
  p_quantity_change numeric,
  p_movement_type text,
  p_notes text default null,
  p_reference text default null
)
returns numeric
language plpgsql
security definer
set search_path=''
as $$
declare
  v_user_id uuid := auth.uid();
  v_venue_id uuid;
  v_after numeric(14,3);
begin
  if v_user_id is null or not private.is_company_member(p_company_id) then
    raise exception 'You do not have access to this business.';
  end if;
  if p_quantity_change is null or p_quantity_change=0 then
    raise exception 'Enter a non-zero stock quantity.';
  end if;
  if p_movement_type not in ('opening','received','sold','used_on_job','returned','adjustment','write_off') then
    raise exception 'Invalid stock movement type.';
  end if;
  update public.business_products
    set quantity_on_hand=quantity_on_hand+p_quantity_change, updated_at=now()
    where company_id=p_company_id and id=p_product_id
      and (venue_id is null or private.can_access_venue(p_company_id,venue_id))
      and quantity_on_hand+p_quantity_change>=0
    returning venue_id,quantity_on_hand into v_venue_id,v_after;
  if not found then
    raise exception 'Product not found, unavailable to your location, or stock cannot fall below zero.';
  end if;
  insert into public.business_stock_movements(company_id,product_id,venue_id,movement_type,quantity_change,quantity_after,reference,notes,created_by)
  values(p_company_id,p_product_id,v_venue_id,p_movement_type,p_quantity_change,v_after,nullif(trim(coalesce(p_reference,'')),''),nullif(trim(coalesce(p_notes,'')),''),v_user_id);
  return v_after;
end;
$$;
revoke all on function public.adjust_business_stock(uuid,uuid,numeric,text,text,text) from public,anon;
grant execute on function public.adjust_business_stock(uuid,uuid,numeric,text,text,text) to authenticated;
