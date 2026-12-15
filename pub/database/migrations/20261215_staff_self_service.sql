-- TavernStack staff self-service, time clock, announcements and shift cash-up
create table if not exists public.staff_clockings (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 clock_in timestamptz not null default now(),
 clock_out timestamptz,
 break_minutes integer not null default 0 check (break_minutes >= 0),
 clock_in_note text,
 clock_out_note text,
 created_at timestamptz not null default now(),
 constraint staff_clockings_valid_time check (clock_out is null or clock_out > clock_in)
);
create unique index if not exists staff_clockings_one_open_shift on public.staff_clockings(workspace_id,venue_id,user_id) where clock_out is null;
create index if not exists staff_clockings_workspace_clock_in on public.staff_clockings(workspace_id,venue_id,clock_in desc);
alter table public.staff_clockings enable row level security;
drop policy if exists staff_clockings_read on public.staff_clockings;
create policy staff_clockings_read on public.staff_clockings for select to authenticated using (private.is_member(workspace_id) and (user_id=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager'])));
drop policy if exists staff_clockings_insert_self on public.staff_clockings;
create policy staff_clockings_insert_self on public.staff_clockings for insert to authenticated with check (private.is_member(workspace_id) and user_id=(select auth.uid()) and clock_out is null);
drop policy if exists staff_clockings_update_self on public.staff_clockings;
create policy staff_clockings_update_self on public.staff_clockings for update to authenticated using (private.is_member(workspace_id) and user_id=(select auth.uid()) and clock_out is null) with check (private.is_member(workspace_id) and user_id=(select auth.uid()));
drop policy if exists staff_clockings_manager_update on public.staff_clockings;
create policy staff_clockings_manager_update on public.staff_clockings for update to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
grant select,insert,update on public.staff_clockings to authenticated;

create table if not exists public.staff_announcements (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete cascade,
 title text not null,
 body text not null,
 priority text not null default 'normal' check(priority in ('normal','important','urgent')),
 published boolean not null default true,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists staff_announcements_scope on public.staff_announcements(workspace_id,venue_id,created_at desc);
alter table public.staff_announcements enable row level security;
drop policy if exists staff_announcements_read on public.staff_announcements;
create policy staff_announcements_read on public.staff_announcements for select to authenticated using (private.is_member(workspace_id) and published and (venue_id is null or venue_id in (select id from public.venues where workspace_id=staff_announcements.workspace_id)));
drop policy if exists staff_announcements_manage on public.staff_announcements;
create policy staff_announcements_manage on public.staff_announcements for all to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
grant select,insert,update,delete on public.staff_announcements to authenticated;

create table if not exists public.staff_announcement_reads (
 id uuid primary key default gen_random_uuid(),
 announcement_id uuid not null references public.staff_announcements(id) on delete cascade,
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 read_at timestamptz not null default now(),
 unique(announcement_id,user_id)
);
alter table public.staff_announcement_reads enable row level security;
drop policy if exists staff_announcement_reads_own on public.staff_announcement_reads;
create policy staff_announcement_reads_own on public.staff_announcement_reads for select to authenticated using (private.is_member(workspace_id) and user_id=(select auth.uid()));
drop policy if exists staff_announcement_reads_insert on public.staff_announcement_reads;
create policy staff_announcement_reads_insert on public.staff_announcement_reads for insert to authenticated with check (private.is_member(workspace_id) and user_id=(select auth.uid()));
grant select,insert on public.staff_announcement_reads to authenticated;

create table if not exists public.shift_cashups (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 trading_date date not null default current_date,
 shift_label text not null default 'Close',
 gross_sales numeric(12,2) not null default 0 check(gross_sales>=0),
 cash_expected numeric(12,2) not null default 0 check(cash_expected>=0),
 cash_counted numeric(12,2) not null default 0 check(cash_counted>=0),
 card_total numeric(12,2) not null default 0 check(card_total>=0),
 refunds numeric(12,2) not null default 0 check(refunds>=0),
 paid_outs numeric(12,2) not null default 0 check(paid_outs>=0),
 notes text,
 status text not null default 'submitted' check(status in ('submitted','reviewed','queried')),
 recorded_by uuid not null references auth.users(id),
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 unique(workspace_id,venue_id,trading_date,shift_label,recorded_by)
);
create index if not exists shift_cashups_scope on public.shift_cashups(workspace_id,venue_id,trading_date desc);
alter table public.shift_cashups enable row level security;
drop policy if exists shift_cashups_read on public.shift_cashups;
create policy shift_cashups_read on public.shift_cashups for select to authenticated using (private.is_member(workspace_id) and (recorded_by=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager'])));
drop policy if exists shift_cashups_insert on public.shift_cashups;
create policy shift_cashups_insert on public.shift_cashups for insert to authenticated with check (private.is_member(workspace_id) and recorded_by=(select auth.uid()) and status='submitted');
drop policy if exists shift_cashups_manager_update on public.shift_cashups;
create policy shift_cashups_manager_update on public.shift_cashups for update to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
grant select,insert,update on public.shift_cashups to authenticated;

drop policy if exists shift_cashups_update_own on public.shift_cashups;
create policy shift_cashups_update_own on public.shift_cashups for update to authenticated using (private.is_member(workspace_id) and recorded_by=(select auth.uid()) and status='submitted') with check (private.is_member(workspace_id) and recorded_by=(select auth.uid()) and status='submitted');

-- Consolidate overlapping update/select policies and index the new foreign keys.
drop policy if exists staff_clockings_update_self on public.staff_clockings;
drop policy if exists staff_clockings_manager_update on public.staff_clockings;
create policy staff_clockings_update on public.staff_clockings for update to authenticated
 using (private.is_member(workspace_id) and ((user_id=(select auth.uid()) and clock_out is null) or private.has_role(workspace_id,array['owner','admin','manager'])))
 with check (private.is_member(workspace_id) and (user_id=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager'])));
drop policy if exists staff_announcements_manage on public.staff_announcements;
drop policy if exists staff_announcements_read on public.staff_announcements;
create policy staff_announcements_read on public.staff_announcements for select to authenticated
 using (private.is_member(workspace_id) and (published or private.has_role(workspace_id,array['owner','admin','manager'])) and (venue_id is null or venue_id in (select id from public.venues where workspace_id=staff_announcements.workspace_id)));
create policy staff_announcements_insert_manager on public.staff_announcements for insert to authenticated with check (private.has_role(workspace_id,array['owner','admin','manager']));
create policy staff_announcements_update_manager on public.staff_announcements for update to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
create policy staff_announcements_delete_manager on public.staff_announcements for delete to authenticated using (private.has_role(workspace_id,array['owner','admin','manager']));
drop policy if exists shift_cashups_manager_update on public.shift_cashups;
drop policy if exists shift_cashups_update_own on public.shift_cashups;
create policy shift_cashups_update on public.shift_cashups for update to authenticated
 using (private.is_member(workspace_id) and ((recorded_by=(select auth.uid()) and status='submitted') or private.has_role(workspace_id,array['owner','admin','manager'])))
 with check (private.is_member(workspace_id) and ((recorded_by=(select auth.uid()) and status='submitted') or private.has_role(workspace_id,array['owner','admin','manager'])));
create index if not exists staff_clockings_user_id_idx on public.staff_clockings(user_id);
create index if not exists staff_clockings_venue_id_idx on public.staff_clockings(venue_id);
create index if not exists staff_announcements_created_by_idx on public.staff_announcements(created_by);
create index if not exists staff_announcements_venue_id_idx on public.staff_announcements(venue_id);
create index if not exists staff_announcement_reads_user_id_idx on public.staff_announcement_reads(user_id);
create index if not exists staff_announcement_reads_workspace_id_idx on public.staff_announcement_reads(workspace_id);
create index if not exists shift_cashups_recorded_by_idx on public.shift_cashups(recorded_by);
create index if not exists shift_cashups_reviewed_by_idx on public.shift_cashups(reviewed_by);
create index if not exists shift_cashups_venue_id_idx on public.shift_cashups(venue_id);
