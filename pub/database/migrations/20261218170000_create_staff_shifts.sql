create table if not exists public.staff_shifts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  staff_user_id uuid not null references auth.users(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  role_label text,
  notes text,
  status text not null default 'scheduled' check (status in ('scheduled','confirmed','completed','cancelled')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_shifts_valid_time check (ends_at > starts_at)
);
create index if not exists staff_shifts_workspace_start_idx on public.staff_shifts(workspace_id, starts_at);
create index if not exists staff_shifts_staff_start_idx on public.staff_shifts(staff_user_id, starts_at);
alter table public.staff_shifts enable row level security;
grant select, insert, update, delete on public.staff_shifts to authenticated;
create policy staff_shifts_select_members on public.staff_shifts for select to authenticated using (private.is_workspace_member(workspace_id));
create policy staff_shifts_insert_managers on public.staff_shifts for insert to authenticated with check (created_by = (select auth.uid()) and private.has_workspace_role(workspace_id, array['owner','admin','manager']));
create policy staff_shifts_update_managers on public.staff_shifts for update to authenticated using (private.has_workspace_role(workspace_id, array['owner','admin','manager'])) with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));
create policy staff_shifts_delete_managers on public.staff_shifts for delete to authenticated using (private.has_workspace_role(workspace_id, array['owner','admin','manager']));
