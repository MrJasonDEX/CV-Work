-- TavernStack Phase 8: people, rotas, leave, attendance, training and tips.
create table if not exists public.staff_profiles (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 display_name text not null check(char_length(trim(display_name)) between 1 and 120),
 job_title text, employment_type text not null default 'hourly' check(employment_type in('hourly','salaried','casual','contractor')),
 hourly_rate numeric(10,2) check(hourly_rate is null or hourly_rate>=0),
 contracted_hours numeric(7,2) check(contracted_hours is null or contracted_hours>=0),
 is_active boolean not null default true, notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(company_id,venue_id,user_id),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.job_positions (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 name text not null check(char_length(trim(name)) between 1 and 80), colour text not null default 'purple',
 is_active boolean not null default true, created_at timestamptz not null default now(),
 unique(company_id,venue_id,name), unique(company_id,venue_id,id),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.staff_availability (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 weekday smallint not null check(weekday between 0 and 6), available_from time, available_to time,
 availability_type text not null default 'available' check(availability_type in('available','unavailable','preferred')),
 effective_from date not null default current_date, effective_to date, notes text,
 created_at timestamptz not null default now(),
 check(effective_to is null or effective_to>=effective_from),
 check((available_from is null and available_to is null) or available_to>available_from),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.rota_shifts (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 user_id uuid not null references auth.users(id), position_id uuid,
 starts_at timestamptz not null, ends_at timestamptz not null,
 break_minutes integer not null default 0 check(break_minutes between 0 and 600),
 status text not null default 'draft' check(status in('draft','published','completed','cancelled')),
 notes text, created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(ends_at>starts_at), unique(company_id,venue_id,id),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 foreign key(company_id,venue_id,position_id) references public.job_positions(company_id,venue_id,id)
);
create index if not exists rota_shifts_venue_start_idx on public.rota_shifts(company_id,venue_id,starts_at);
create index if not exists rota_shifts_user_start_idx on public.rota_shifts(company_id,user_id,starts_at);
create table if not exists public.shift_swap_requests (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 shift_id uuid not null, requested_by uuid not null references auth.users(id),
 target_user_id uuid references auth.users(id), message text,
 status text not null default 'pending' check(status in('pending','accepted','declined','approved','cancelled')),
 reviewed_by uuid references auth.users(id), reviewed_at timestamptz, created_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 foreign key(company_id,venue_id,shift_id) references public.rota_shifts(company_id,venue_id,id) on delete cascade
);
create table if not exists public.leave_requests (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 user_id uuid not null references auth.users(id),
 leave_type text not null default 'holiday' check(leave_type in('holiday','unpaid','sick','other')),
 starts_on date not null, ends_on date not null, notes text,
 status text not null default 'pending' check(status in('pending','approved','declined','cancelled')),
 decided_by uuid references auth.users(id), decided_at timestamptz, created_at timestamptz not null default now(),
 check(ends_on>=starts_on), foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.staff_absences (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 user_id uuid not null references auth.users(id), starts_at timestamptz not null, ends_at timestamptz,
 absence_type text not null default 'sickness' check(absence_type in('sickness','no_show','other')),
 notes text, recorded_by uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now(),
 check(ends_at is null or ends_at>starts_at), foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.time_entries (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 user_id uuid not null references auth.users(id), shift_id uuid references public.rota_shifts(id) on delete set null,
 clocked_in_at timestamptz not null default now(), clocked_out_at timestamptz,
 break_minutes integer not null default 0 check(break_minutes between 0 and 600), notes text,
 approved_by uuid references auth.users(id), created_at timestamptz not null default now(),
 check(clocked_out_at is null or clocked_out_at>clocked_in_at),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create index if not exists time_entries_venue_clock_idx on public.time_entries(company_id,venue_id,clocked_in_at desc);
create table if not exists public.training_records (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 user_id uuid not null references auth.users(id), course_name text not null check(char_length(trim(course_name)) between 1 and 160),
 completed_on date, expires_on date, certificate_url text, notes text,
 created_by uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), check(expires_on is null or completed_on is null or expires_on>=completed_on),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.tip_pools (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 service_date date not null, gross_amount numeric(12,2) not null check(gross_amount>=0),
 distribution_method text not null default 'hours_worked' check(distribution_method in('hours_worked','equal','manual')),
 notes text, status text not null default 'draft' check(status in('draft','approved','paid')),
 created_by uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now(),
 unique(company_id,venue_id,service_date,id), unique(company_id,venue_id,id),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.tip_allocations (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 pool_id uuid not null, user_id uuid not null references auth.users(id),
 amount numeric(12,2) not null check(amount>=0), notes text, created_at timestamptz not null default now(),
 unique(pool_id,user_id), foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 foreign key(company_id,venue_id,pool_id) references public.tip_pools(company_id,venue_id,id) on delete cascade
);

alter table public.staff_profiles enable row level security;
alter table public.job_positions enable row level security;
alter table public.staff_availability enable row level security;
alter table public.rota_shifts enable row level security;
alter table public.shift_swap_requests enable row level security;
alter table public.leave_requests enable row level security;
alter table public.staff_absences enable row level security;
alter table public.time_entries enable row level security;
alter table public.training_records enable row level security;
alter table public.tip_pools enable row level security;
alter table public.tip_allocations enable row level security;
revoke all on public.staff_profiles,public.job_positions,public.staff_availability,public.rota_shifts,public.shift_swap_requests,public.leave_requests,public.staff_absences,public.time_entries,public.training_records,public.tip_pools,public.tip_allocations from anon,authenticated;
grant select,insert,update,delete on public.staff_profiles,public.job_positions,public.staff_availability,public.rota_shifts,public.shift_swap_requests,public.leave_requests,public.staff_absences,public.time_entries,public.training_records,public.tip_pools,public.tip_allocations to authenticated;

create policy "Staff profiles visible to self and managers" on public.staff_profiles for select to authenticated using((select auth.uid())=user_id or (private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)));
create policy "Managers manage staff profiles" on public.staff_profiles for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Venue members read job positions" on public.job_positions for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers manage job positions" on public.job_positions for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Staff read own availability and managers read venue availability" on public.staff_availability for select to authenticated using((select auth.uid())=user_id or (private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)));
create policy "Staff manage own availability" on public.staff_availability for insert to authenticated with check((select auth.uid())=user_id and private.can_access_venue(company_id,venue_id));
create policy "Staff update own availability" on public.staff_availability for update to authenticated using((select auth.uid())=user_id and private.can_access_venue(company_id,venue_id)) with check((select auth.uid())=user_id and private.can_access_venue(company_id,venue_id));
create policy "Staff delete own availability" on public.staff_availability for delete to authenticated using((select auth.uid())=user_id and private.can_access_venue(company_id,venue_id));
create policy "Managers manage availability" on public.staff_availability for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Staff read assigned shifts and managers read rota" on public.rota_shifts for select to authenticated using((select auth.uid())=user_id or (private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)));
create policy "Managers manage rota shifts" on public.rota_shifts for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Swap participants and managers read requests" on public.shift_swap_requests for select to authenticated using((select auth.uid()) in(requested_by,target_user_id) or (private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)));
create policy "Staff request own shift swap" on public.shift_swap_requests for insert to authenticated with check(requested_by=(select auth.uid()) and private.can_access_venue(company_id,venue_id) and exists(select 1 from public.rota_shifts s where s.id=shift_swap_requests.shift_id and s.company_id=shift_swap_requests.company_id and s.venue_id=shift_swap_requests.venue_id and s.user_id=(select auth.uid())));
create policy "Managers review swap requests" on public.shift_swap_requests for update to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Staff read own leave and managers read venue leave" on public.leave_requests for select to authenticated using((select auth.uid())=user_id or (private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)));
create policy "Staff request own leave" on public.leave_requests for insert to authenticated with check(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id));
create policy "Managers review leave requests" on public.leave_requests for update to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Staff read own absences and managers read venue absences" on public.staff_absences for select to authenticated using((select auth.uid())=user_id or (private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)));
create policy "Managers manage absences" on public.staff_absences for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Staff read own time entries and managers read venue entries" on public.time_entries for select to authenticated using((select auth.uid())=user_id or (private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)));
create policy "Managers manage time entries" on public.time_entries for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Staff read own training and managers read venue training" on public.training_records for select to authenticated using((select auth.uid())=user_id or (private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)));
create policy "Managers manage training records" on public.training_records for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Venue members read tip pools" on public.tip_pools for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers manage tip pools" on public.tip_pools for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Staff read own tip allocations and managers read venue allocations" on public.tip_allocations for select to authenticated using((select auth.uid())=user_id or (private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)));
create policy "Managers manage tip allocations" on public.tip_allocations for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));

create or replace function private.clock_in_self(p_company_id uuid,p_venue_id uuid,p_shift_id uuid default null)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in before clocking in.'; end if;
 if not private.can_access_venue(p_company_id,p_venue_id) then raise exception 'You do not have access to this venue.'; end if;
 if p_shift_id is not null and not exists(select 1 from public.rota_shifts s where s.id=p_shift_id and s.company_id=p_company_id and s.venue_id=p_venue_id and s.user_id=auth.uid() and s.status='published') then raise exception 'That shift is not assigned to you.'; end if;
 if exists(select 1 from public.time_entries t where t.company_id=p_company_id and t.venue_id=p_venue_id and t.user_id=auth.uid() and t.clocked_out_at is null) then raise exception 'You already have an open clock-in.'; end if;
 insert into public.time_entries(company_id,venue_id,user_id,shift_id,clocked_in_at) values(p_company_id,p_venue_id,auth.uid(),p_shift_id,now()) returning id into v_id;
 return v_id;
end; $function$;
create or replace function private.clock_out_self(p_entry_id uuid,p_break_minutes integer default 0,p_notes text default null)
returns void language plpgsql security definer set search_path='' as $function$
declare v_entry public.time_entries%rowtype;
begin
 if auth.uid() is null then raise exception 'Sign in before clocking out.'; end if;
 if p_break_minutes not between 0 and 600 then raise exception 'Break must be between 0 and 600 minutes.'; end if;
 select * into v_entry from public.time_entries where id=p_entry_id and user_id=auth.uid() for update;
 if not found then raise exception 'Open time entry not found.'; end if;
 if v_entry.clocked_out_at is not null then raise exception 'This shift is already clocked out.'; end if;
 update public.time_entries set clocked_out_at=now(),break_minutes=p_break_minutes,notes=nullif(trim(p_notes),'') where id=p_entry_id;
end; $function$;
create or replace function public.clock_in_self(p_company_id uuid,p_venue_id uuid,p_shift_id uuid default null)
returns uuid language sql security invoker set search_path='' as $function$ select private.clock_in_self(p_company_id,p_venue_id,p_shift_id); $function$;
create or replace function public.clock_out_self(p_entry_id uuid,p_break_minutes integer default 0,p_notes text default null)
returns void language sql security invoker set search_path='' as $function$ select private.clock_out_self(p_entry_id,p_break_minutes,p_notes); $function$;
revoke all on function private.clock_in_self(uuid,uuid,uuid) from public,anon;
revoke all on function private.clock_out_self(uuid,integer,text) from public,anon;
grant execute on function private.clock_in_self(uuid,uuid,uuid) to authenticated;
grant execute on function private.clock_out_self(uuid,integer,text) to authenticated;
revoke all on function public.clock_in_self(uuid,uuid,uuid) from public,anon;
revoke all on function public.clock_out_self(uuid,integer,text) from public,anon;
grant execute on function public.clock_in_self(uuid,uuid,uuid) to authenticated;
grant execute on function public.clock_out_self(uuid,integer,text) to authenticated;
