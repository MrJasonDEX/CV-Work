create table if not exists public.product_aliases (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 product_id uuid not null references public.products(id) on delete cascade,
 alias text not null check (length(trim(alias)) between 1 and 120),
 normalized_alias text generated always as (lower(trim(alias))) stored,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 constraint product_aliases_workspace_alias_unique unique(workspace_id,normalized_alias)
);
create index if not exists product_aliases_product_id_idx on public.product_aliases(product_id);
alter table public.product_aliases enable row level security;
grant select,insert,delete on public.product_aliases to authenticated;
drop policy if exists product_aliases_read_members on public.product_aliases;
create policy product_aliases_read_members on public.product_aliases for select to authenticated using (private.is_member(workspace_id));
drop policy if exists product_aliases_insert_managers on public.product_aliases;
create policy product_aliases_insert_managers on public.product_aliases for insert to authenticated with check (private.has_role(workspace_id,array['owner','admin','manager']) and created_by=(select auth.uid()));
drop policy if exists product_aliases_delete_managers on public.product_aliases;
create policy product_aliases_delete_managers on public.product_aliases for delete to authenticated using (private.has_role(workspace_id,array['owner','admin','manager']));
