-- Phase 6: cellar operations — keg tracking, cleaning schedules and temperature logs.
create table if not exists public.cellar_keg_taps (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 tap_name text not null,
 product_id uuid references public.products(id) on delete set null,
 installed_at timestamptz,
 expected_pints numeric(10,2) not null default 88 check(expected_pints>0),
 active boolean not null default true,
 notes text,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists cellar_keg_taps_scope_idx on public.cellar_keg_taps(workspace_id,venue_id,active,tap_name);
alter table public.cellar_keg_taps enable row level security;
revoke all on public.cellar_keg_taps from anon,authenticated;
grant select,insert,delete on public.cellar_keg_taps to authenticated;
grant update(product_id,installed_at,expected_pints,updated_at) on public.cellar_keg_taps to authenticated;
drop policy if exists cellar_keg_taps_read on public.cellar_keg_taps;
create policy cellar_keg_taps_read on public.cellar_keg_taps for select to authenticated using(private.is_member(workspace_id));
drop policy if exists cellar_keg_taps_manager_insert on public.cellar_keg_taps;
create policy cellar_keg_taps_manager_insert on public.cellar_keg_taps for insert to authenticated with check(private.has_role(workspace_id,array['owner','manager']::text[]) and created_by=(select auth.uid()));
drop policy if exists cellar_keg_taps_manager_delete on public.cellar_keg_taps;
create policy cellar_keg_taps_manager_delete on public.cellar_keg_taps for delete to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[]));
drop policy if exists cellar_keg_taps_member_update on public.cellar_keg_taps;
create policy cellar_keg_taps_member_update on public.cellar_keg_taps for update to authenticated using(private.is_member(workspace_id)) with check(private.is_member(workspace_id));

create table if not exists public.cellar_keg_changes (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 tap_id uuid not null references public.cellar_keg_taps(id) on delete cascade,
 product_id uuid references public.products(id) on delete set null,
 installed_at timestamptz not null default now(),
 removed_at timestamptz,
 expected_pints numeric(10,2) not null default 88,
 actual_pints numeric(10,2),
 variance_pints numeric(10,2),
 notes text,
 recorded_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create index if not exists cellar_keg_changes_scope_idx on public.cellar_keg_changes(workspace_id,venue_id,created_at desc);
alter table public.cellar_keg_changes enable row level security;
revoke all on public.cellar_keg_changes from anon,authenticated;
grant select,insert on public.cellar_keg_changes to authenticated;
drop policy if exists cellar_keg_changes_read on public.cellar_keg_changes;
create policy cellar_keg_changes_read on public.cellar_keg_changes for select to authenticated using(private.is_member(workspace_id));
drop policy if exists cellar_keg_changes_insert on public.cellar_keg_changes;
create policy cellar_keg_changes_insert on public.cellar_keg_changes for insert to authenticated with check(private.is_member(workspace_id) and recorded_by=(select auth.uid()) and exists(select 1 from public.cellar_keg_taps t where t.id=tap_id and t.workspace_id=cellar_keg_changes.workspace_id and t.venue_id=cellar_keg_changes.venue_id));

create table if not exists public.cellar_cleaning_schedules (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 line_name text not null,
 interval_days integer not null default 7 check(interval_days between 1 and 90),
 last_cleaned_at timestamptz,
 next_due_at timestamptz,
 assigned_to text,
 active boolean not null default true,
 notes text,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists cellar_cleaning_due_idx on public.cellar_cleaning_schedules(workspace_id,venue_id,active,next_due_at);
alter table public.cellar_cleaning_schedules enable row level security;
revoke all on public.cellar_cleaning_schedules from anon,authenticated;
grant select,insert,delete on public.cellar_cleaning_schedules to authenticated;
grant update(last_cleaned_at,next_due_at,updated_at) on public.cellar_cleaning_schedules to authenticated;
drop policy if exists cellar_cleaning_read on public.cellar_cleaning_schedules;
create policy cellar_cleaning_read on public.cellar_cleaning_schedules for select to authenticated using(private.is_member(workspace_id));
drop policy if exists cellar_cleaning_manager_insert on public.cellar_cleaning_schedules;
create policy cellar_cleaning_manager_insert on public.cellar_cleaning_schedules for insert to authenticated with check(private.has_role(workspace_id,array['owner','manager']::text[]) and created_by=(select auth.uid()));
drop policy if exists cellar_cleaning_manager_delete on public.cellar_cleaning_schedules;
create policy cellar_cleaning_manager_delete on public.cellar_cleaning_schedules for delete to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[]));
drop policy if exists cellar_cleaning_manager_update on public.cellar_cleaning_schedules;
create policy cellar_cleaning_manager_update on public.cellar_cleaning_schedules for update to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));
drop policy if exists cellar_cleaning_member_mark_clean on public.cellar_cleaning_schedules;
create policy cellar_cleaning_member_mark_clean on public.cellar_cleaning_schedules for update to authenticated using(private.is_member(workspace_id)) with check(private.is_member(workspace_id));

create table if not exists public.cellar_temperature_logs (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 area text not null,
 temperature_c numeric(5,2) not null check(temperature_c between -40 and 80),
 min_temp_c numeric(5,2) not null default 0,
 max_temp_c numeric(5,2) not null default 5,
 in_range boolean generated always as (temperature_c>=min_temp_c and temperature_c<=max_temp_c) stored,
 notes text,
 recorded_by uuid not null references auth.users(id),
 recorded_at timestamptz not null default now(),
 check(min_temp_c<max_temp_c)
);
create index if not exists cellar_temperature_scope_idx on public.cellar_temperature_logs(workspace_id,venue_id,recorded_at desc);
alter table public.cellar_temperature_logs enable row level security;
revoke all on public.cellar_temperature_logs from anon,authenticated;
grant select,insert on public.cellar_temperature_logs to authenticated;
drop policy if exists cellar_temperature_read on public.cellar_temperature_logs;
create policy cellar_temperature_read on public.cellar_temperature_logs for select to authenticated using(private.is_member(workspace_id));
drop policy if exists cellar_temperature_insert on public.cellar_temperature_logs;
create policy cellar_temperature_insert on public.cellar_temperature_logs for insert to authenticated with check(private.is_member(workspace_id) and recorded_by=(select auth.uid()));
