create table if not exists public.staff_availability (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, day_of_week smallint not null check(day_of_week between 0 and 6),
 starts_at time not null, ends_at time not null, effective_from date not null default current_date, effective_until date,
 notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint staff_availability_time_check check(ends_at > starts_at),
 constraint staff_availability_dates_check check(effective_until is null or effective_until >= effective_from)
);
create index if not exists staff_availability_workspace_day_idx on public.staff_availability(workspace_id,day_of_week,effective_from);
create index if not exists staff_availability_user_idx on public.staff_availability(user_id);
alter table public.staff_availability enable row level security;
grant select,insert,update,delete on public.staff_availability to authenticated;
create policy staff_availability_select_members on public.staff_availability for select to authenticated using(private.has_workspace_role(workspace_id,array['owner','admin','manager']) or user_id=(select auth.uid()));
create policy staff_availability_insert_self on public.staff_availability for insert to authenticated with check(user_id=(select auth.uid()) and private.is_workspace_member(workspace_id));
create policy staff_availability_update_self_or_managers on public.staff_availability for update to authenticated using(user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager'])) with check(user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager']));
create policy staff_availability_delete_self_or_managers on public.staff_availability for delete to authenticated using(user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager']));
create table if not exists public.staff_shift_swap_requests (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 shift_id uuid not null references public.staff_shifts(id) on delete cascade, requester_user_id uuid not null references auth.users(id) on delete cascade,
 target_user_id uuid references auth.users(id) on delete set null, message text,
 status text not null default 'pending' check(status in ('pending','accepted','approved','rejected','cancelled')),
 reviewed_by uuid references auth.users(id) on delete set null, reviewed_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists staff_shift_swap_workspace_status_idx on public.staff_shift_swap_requests(workspace_id,status,created_at desc);
create index if not exists staff_shift_swap_shift_idx on public.staff_shift_swap_requests(shift_id);
create index if not exists staff_shift_swap_target_idx on public.staff_shift_swap_requests(target_user_id);
create index if not exists staff_shift_swap_reviewed_by_idx on public.staff_shift_swap_requests(reviewed_by);
alter table public.staff_shift_swap_requests enable row level security;
grant select,insert,update on public.staff_shift_swap_requests to authenticated;
create policy staff_shift_swap_select_members on public.staff_shift_swap_requests for select to authenticated using(private.is_workspace_member(workspace_id));
create policy staff_shift_swap_insert_own on public.staff_shift_swap_requests for insert to authenticated with check(requester_user_id=(select auth.uid()) and exists(select 1 from public.staff_shifts s where s.id=shift_id and s.workspace_id=workspace_id and s.staff_user_id=(select auth.uid()) and s.status='scheduled') and private.is_workspace_member(workspace_id));
create policy staff_shift_swap_update_participants_or_managers on public.staff_shift_swap_requests for update to authenticated using(requester_user_id=(select auth.uid()) or target_user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager'])) with check(requester_user_id=(select auth.uid()) or target_user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager']));