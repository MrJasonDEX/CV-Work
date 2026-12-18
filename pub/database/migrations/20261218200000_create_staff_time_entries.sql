create table if not exists public.staff_time_entries (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, shift_id uuid references public.staff_shifts(id) on delete set null,
 clocked_in_at timestamptz not null default now(), clocked_out_at timestamptz,
 status text not null default 'clocked_in' check(status in ('clocked_in','on_break','completed','corrected')),
 break_minutes integer not null default 0 check(break_minutes >= 0), notes text, manager_note text,
 corrected_by uuid references auth.users(id) on delete set null, corrected_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint staff_time_entry_clock_order check(clocked_out_at is null or clocked_out_at > clocked_in_at)
);
create unique index if not exists staff_time_entries_one_open_per_user on public.staff_time_entries(workspace_id,user_id) where clocked_out_at is null;
create index if not exists staff_time_entries_workspace_clockin_idx on public.staff_time_entries(workspace_id,clocked_in_at desc);
create index if not exists staff_time_entries_user_clockin_idx on public.staff_time_entries(user_id,clocked_in_at desc);
create index if not exists staff_time_entries_shift_idx on public.staff_time_entries(shift_id);
alter table public.staff_time_entries enable row level security;
grant select,insert,update on public.staff_time_entries to authenticated;
create policy staff_time_entries_select_own_or_managers on public.staff_time_entries for select to authenticated using(user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager']));
create policy staff_time_entries_insert_self on public.staff_time_entries for insert to authenticated with check(user_id=(select auth.uid()) and private.is_workspace_member(workspace_id) and status='clocked_in' and clocked_out_at is null and corrected_by is null);
create policy staff_time_entries_update_self_or_managers on public.staff_time_entries for update to authenticated using(user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager'])) with check(user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager']));
create table if not exists public.staff_time_entry_breaks (
 id uuid primary key default gen_random_uuid(), time_entry_id uuid not null references public.staff_time_entries(id) on delete cascade,
 started_at timestamptz not null default now(), ended_at timestamptz, created_at timestamptz not null default now(),
 constraint staff_time_break_order check(ended_at is null or ended_at > started_at)
);
create index if not exists staff_time_entry_breaks_entry_idx on public.staff_time_entry_breaks(time_entry_id);
alter table public.staff_time_entry_breaks enable row level security;
grant select,insert,update on public.staff_time_entry_breaks to authenticated;
create policy staff_time_breaks_select_participants on public.staff_time_entry_breaks for select to authenticated using(exists(select 1 from public.staff_time_entries e where e.id=time_entry_id and (e.user_id=(select auth.uid()) or private.has_workspace_role(e.workspace_id,array['owner','admin','manager']))));
create policy staff_time_breaks_insert_own on public.staff_time_entry_breaks for insert to authenticated with check(exists(select 1 from public.staff_time_entries e where e.id=time_entry_id and e.user_id=(select auth.uid()) and e.clocked_out_at is null));
create policy staff_time_breaks_update_own_or_managers on public.staff_time_entry_breaks for update to authenticated using(exists(select 1 from public.staff_time_entries e where e.id=time_entry_id and (e.user_id=(select auth.uid()) or private.has_workspace_role(e.workspace_id,array['owner','admin','manager'])))) with check(exists(select 1 from public.staff_time_entries e where e.id=time_entry_id and (e.user_id=(select auth.uid()) or private.has_workspace_role(e.workspace_id,array['owner','admin','manager']))));
create or replace function public.guard_staff_time_entry_updates()
returns trigger language plpgsql set search_path = '' as $$
begin
 if (select auth.uid()) = old.user_id and not private.has_workspace_role(old.workspace_id,array['owner','admin','manager']) then
  if new.workspace_id <> old.workspace_id or new.user_id <> old.user_id or new.shift_id is distinct from old.shift_id
   or new.clocked_in_at <> old.clocked_in_at or new.break_minutes <> old.break_minutes
   or new.notes is distinct from old.notes or new.manager_note is distinct from old.manager_note
   or new.corrected_by is distinct from old.corrected_by or new.corrected_at is distinct from old.corrected_at
   or new.created_at <> old.created_at then
   raise exception 'Staff can only clock out and change their break status. Ask a manager to correct a timesheet.';
  end if;
  if old.clocked_out_at is not null then raise exception 'A completed time entry cannot be changed by staff.'; end if;
  if new.clocked_out_at is not null and new.clocked_out_at <= old.clocked_in_at then raise exception 'Clock-out must be after clock-in.'; end if;
  if new.status not in ('clocked_in','on_break','completed') then raise exception 'Invalid staff time entry status.'; end if;
 end if;
 return new;
end;
$$;
create trigger guard_staff_time_entry_updates before update on public.staff_time_entries for each row execute function public.guard_staff_time_entry_updates();
