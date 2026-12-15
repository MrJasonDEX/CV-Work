-- 20261215_02: pricing, sales imports and stock valuation
-- This migration has been applied to the live BAR STOCK AI Supabase project.
create table if not exists public.product_pricing(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id) on delete cascade,
 product_id uuid not null references public.products(id) on delete cascade,
 cost_price numeric(12,4) not null default 0 check(cost_price>=0),
 sell_price numeric(12,4) not null default 0 check(sell_price>=0),
 sale_units_per_stock_unit numeric(14,4) not null default 1 check(sale_units_per_stock_unit>0),
 updated_by uuid references auth.users(id),updated_at timestamptz not null default now(),unique(workspace_id,product_id)
);
alter table public.product_pricing enable row level security;
drop policy if exists product_pricing_manager_all on public.product_pricing;
create policy product_pricing_manager_all on public.product_pricing for all to authenticated
using(private.has_workspace_role(workspace_id,array['owner','admin','manager']))
with check(private.has_workspace_role(workspace_id,array['owner','admin','manager']));
revoke all on public.product_pricing from anon;
grant select,insert,update,delete on public.product_pricing to authenticated;
create index if not exists product_pricing_workspace_idx on public.product_pricing(workspace_id,product_id);

create table if not exists public.sales_imports(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id) on delete cascade,
 period_start date not null,period_end date not null,imported_by uuid not null references auth.users(id),
 imported_at timestamptz not null default now(),source_filename text not null,file_fingerprint text,
 check(period_end>=period_start),unique(workspace_id,period_start,period_end,source_filename)
);
create table if not exists public.sales_lines(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id) on delete cascade,
 import_id uuid not null references public.sales_imports(id) on delete cascade,
 product_id uuid not null references public.products(id),qty_sold numeric(14,4) not null check(qty_sold>=0),
 net_value numeric(14,2) not null default 0 check(net_value>=0),source_product_name text
);
create table if not exists public.sales_name_aliases(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id) on delete cascade,
 source_name text not null,product_id uuid not null references public.products(id) on delete cascade,
 created_by uuid references auth.users(id),created_at timestamptz not null default now(),unique(workspace_id,source_name)
);
alter table public.sales_imports enable row level security;
alter table public.sales_lines enable row level security;
alter table public.sales_name_aliases enable row level security;
drop policy if exists sales_imports_manager_all on public.sales_imports;
create policy sales_imports_manager_all on public.sales_imports for all to authenticated using(private.has_workspace_role(workspace_id,array['owner','admin','manager'])) with check(private.has_workspace_role(workspace_id,array['owner','admin','manager']));
drop policy if exists sales_lines_manager_all on public.sales_lines;
create policy sales_lines_manager_all on public.sales_lines for all to authenticated using(private.has_workspace_role(workspace_id,array['owner','admin','manager'])) with check(private.has_workspace_role(workspace_id,array['owner','admin','manager']));
drop policy if exists sales_aliases_manager_all on public.sales_name_aliases;
create policy sales_aliases_manager_all on public.sales_name_aliases for all to authenticated using(private.has_workspace_role(workspace_id,array['owner','admin','manager'])) with check(private.has_workspace_role(workspace_id,array['owner','admin','manager']));
revoke all on public.sales_imports,public.sales_lines,public.sales_name_aliases from anon;
grant select,insert,update,delete on public.sales_imports,public.sales_lines,public.sales_name_aliases to authenticated;
create index if not exists sales_imports_workspace_period_idx on public.sales_imports(workspace_id,period_start,period_end);
create index if not exists sales_lines_import_product_idx on public.sales_lines(import_id,product_id);
create index if not exists sales_lines_workspace_product_idx on public.sales_lines(workspace_id,product_id);
create index if not exists sales_aliases_workspace_name_idx on public.sales_name_aliases(workspace_id,source_name);
create unique index if not exists sales_imports_workspace_period_fingerprint_uidx on public.sales_imports(workspace_id,period_start,period_end,file_fingerprint) where file_fingerprint is not null;

do $$
begin
 if not exists(select 1 from pg_constraint where conname='product_pricing_product_workspace_fkey') then
  alter table public.product_pricing add constraint product_pricing_product_workspace_fkey foreign key(product_id,workspace_id) references public.products(id,workspace_id) on delete cascade;
 end if;
 if not exists(select 1 from pg_constraint where conname='sales_lines_product_workspace_fkey') then
  alter table public.sales_lines add constraint sales_lines_product_workspace_fkey foreign key(product_id,workspace_id) references public.products(id,workspace_id) on delete cascade;
 end if;
 if not exists(select 1 from pg_constraint where conname='sales_alias_product_workspace_fkey') then
  alter table public.sales_name_aliases add constraint sales_alias_product_workspace_fkey foreign key(product_id,workspace_id) references public.products(id,workspace_id) on delete cascade;
 end if;
end $$;

create or replace function private.seed_default_storage_areas()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.storage_areas(workspace_id,name,sort_order)
 values(new.id,'Back bar',10),(new.id,'Cellar',20),(new.id,'Store room',30)
 on conflict(workspace_id,name) do nothing;
 return new;
end $$;
revoke all on function private.seed_default_storage_areas() from public,anon,authenticated;
drop trigger if exists seed_default_storage_areas_after_workspace_insert on public.workspaces;
create trigger seed_default_storage_areas_after_workspace_insert after insert on public.workspaces
for each row execute function private.seed_default_storage_areas();

create or replace function public.complete_stocktake(p_stocktake_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_workspace uuid; v_status text; v_actor uuid:=auth.uid(); r record; v_count integer;
begin
 if v_actor is null then raise exception 'Authentication required'; end if;
 select workspace_id,status into v_workspace,v_status from public.stocktakes where id=p_stocktake_id for update;
 if not found or not private.has_workspace_role(v_workspace,array['owner','admin','manager']) then raise exception 'Manager access required'; end if;
 if v_status='completed' then return; end if;
 if v_status not in ('in_progress','submitted') then raise exception 'Stocktake cannot be completed'; end if;
 select count(*) into v_count from public.stocktake_counts where stocktake_id=p_stocktake_id and counted_at is not null;
 if v_count=0 then raise exception 'Count at least one product before completing'; end if;
 for r in select product_id,counted_qty from public.stocktake_counts where stocktake_id=p_stocktake_id and counted_at is not null order by product_id loop
  perform public.record_stock_count(r.product_id,r.counted_qty,'Stocktake '||p_stocktake_id::text);
 end loop;
 update public.stocktakes set status='completed',completed_by=v_actor,completed_at=now() where id=p_stocktake_id;
 insert into public.audit_log(workspace_id,actor_user_id,action,entity_type,entity_id,details)
 values(v_workspace,v_actor,'stocktake_completed','stocktake',p_stocktake_id,jsonb_build_object('counts',v_count));
end $$;
revoke all on function public.complete_stocktake(uuid) from public,anon;
grant execute on function public.complete_stocktake(uuid) to authenticated;
