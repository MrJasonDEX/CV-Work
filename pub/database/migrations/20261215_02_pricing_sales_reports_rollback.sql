-- Rollback 20261215_02: pricing and sales imports
drop trigger if exists seed_default_storage_areas_after_workspace_insert on public.workspaces;
drop function if exists private.seed_default_storage_areas();
drop index if exists public.sales_imports_workspace_period_fingerprint_uidx;
alter table if exists public.sales_name_aliases drop constraint if exists sales_alias_product_workspace_fkey;
alter table if exists public.sales_lines drop constraint if exists sales_lines_product_workspace_fkey;
alter table if exists public.product_pricing drop constraint if exists product_pricing_product_workspace_fkey;
drop table if exists public.sales_name_aliases cascade;
drop table if exists public.sales_lines cascade;
drop table if exists public.sales_imports cascade;
drop table if exists public.product_pricing cascade;
