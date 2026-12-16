create table if not exists public.supplier_price_book (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 supplier_id uuid not null references public.suppliers(id) on delete cascade,
 product_id uuid not null references public.products(id) on delete cascade,
 supplier_sku text,
 pack_size text,
 unit_cost numeric(12,4) not null check(unit_cost>=0),
 effective_date date not null default current_date,
 source text not null default 'manual',
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(workspace_id,supplier_id,product_id,effective_date)
);
create index if not exists supplier_price_book_product_idx on public.supplier_price_book(workspace_id,product_id,effective_date desc);
create index if not exists supplier_price_book_supplier_idx on public.supplier_price_book(workspace_id,supplier_id,effective_date desc);
alter table public.supplier_price_book enable row level security;
grant select,insert,update,delete on public.supplier_price_book to authenticated;
drop policy if exists supplier_price_book_read on public.supplier_price_book;
create policy supplier_price_book_read on public.supplier_price_book for select to authenticated using (private.has_role(workspace_id,array['owner','manager','staff']::text[]));
drop policy if exists supplier_price_book_insert on public.supplier_price_book;
create policy supplier_price_book_insert on public.supplier_price_book for insert to authenticated with check (private.has_role(workspace_id,array['owner','manager']::text[]));
drop policy if exists supplier_price_book_update on public.supplier_price_book;
create policy supplier_price_book_update on public.supplier_price_book for update to authenticated using (private.has_role(workspace_id,array['owner','manager']::text[])) with check (private.has_role(workspace_id,array['owner','manager']::text[]));
drop policy if exists supplier_price_book_delete on public.supplier_price_book;
create policy supplier_price_book_delete on public.supplier_price_book for delete to authenticated using (private.has_role(workspace_id,array['owner','manager']::text[]));
drop trigger if exists aaa_workspace_subscription_guard on public.supplier_price_book;
create trigger aaa_workspace_subscription_guard before insert or update or delete on public.supplier_price_book for each row execute function private.enforce_workspace_subscription_write();
drop trigger if exists ts_plan_feature_guard on public.supplier_price_book;
create trigger ts_plan_feature_guard before insert or update or delete on public.supplier_price_book for each row execute function private.enforce_workspace_feature_write('supplierprices');