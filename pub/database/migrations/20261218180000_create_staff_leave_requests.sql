create table if not exists public.staff_leave_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete restrict,
  starts_on date not null,
  ends_on date not null,
  reason text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_leave_requests_valid_dates check (ends_on >= starts_on)
);
create index if not exists staff_leave_requests_workspace_status_dates_idx
  on public.staff_leave_requests(workspace_id, status, starts_on);
create index if not exists staff_leave_requests_user_dates_idx
  on public.staff_leave_requests(user_id, starts_on);
alter table public.staff_leave_requests enable row level security;
grant select, insert, update on public.staff_leave_requests to authenticated;
create policy staff_leave_requests_select_own_or_managers
  on public.staff_leave_requests for select to authenticated
  using (
    private.is_workspace_member(workspace_id)
    and (
      user_id = (select auth.uid())
      or private.has_workspace_role(workspace_id, array['owner','admin','manager'])
    )
  );
create policy staff_leave_requests_insert_own
  on public.staff_leave_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and reviewed_by is null
    and private.is_workspace_member(workspace_id)
  );
create policy staff_leave_requests_update_managers
  on public.staff_leave_requests for update to authenticated
  using (private.has_workspace_role(workspace_id, array['owner','admin','manager']))
  with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));
