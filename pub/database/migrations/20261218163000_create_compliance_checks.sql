create table if not exists public.compliance_checks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  category text not null check (category in ('food_safety','cellar','fire_safety','cleaning','licensing','general')),
  check_name text not null check (length(trim(check_name)) between 2 and 160),
  result text not null check (result in ('pass','fail','action_required','not_applicable')),
  measured_value text,
  notes text,
  checked_by uuid not null references auth.users(id),
  checked_at timestamptz not null default now(),
  due_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists compliance_checks_workspace_checked_idx on public.compliance_checks(workspace_id, checked_at desc);
create index if not exists compliance_checks_workspace_due_idx on public.compliance_checks(workspace_id, due_at) where due_at is not null;
alter table public.compliance_checks enable row level security;
grant select, insert, update on public.compliance_checks to authenticated;
create policy compliance_checks_select_members on public.compliance_checks for select to authenticated using (private.is_workspace_member(workspace_id));
create policy compliance_checks_insert_members on public.compliance_checks for insert to authenticated with check (checked_by = (select auth.uid()) and private.is_workspace_member(workspace_id));
create policy compliance_checks_update_managers on public.compliance_checks for update to authenticated using (private.has_workspace_role(workspace_id, array['owner','admin','manager'])) with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));
