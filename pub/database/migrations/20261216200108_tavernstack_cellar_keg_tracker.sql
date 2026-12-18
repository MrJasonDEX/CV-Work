-- TavernStack Phase 7: keg, cellar, line-cleaning and temperature records.
create table if not exists public.cellar_lines(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 line_name text not null check(char_length(trim(line_name)) between 1 and 80),
 tap_label text,
 is_active boolean not null default true,
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 unique(company_id,venue_id,id),
 unique(company_id,venue_id,line_name),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.keg_sessions(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 line_id uuid not null,
 product_id uuid not null,
 keg_size_litres numeric(8,2) not null check(keg_size_litres between 5 and 100),
 expected_pints numeric(10,2) not null,
 actual_pints numeric(10,2),
 variance_pints numeric(10,2) generated always as (case when actual_pints is null then null else expected_pints-actual_pints end) stored,
 tapped_at timestamptz not null default now(),
 finished_at timestamptz,
 status text not null default 'active' check(status in('active','finished')),
 notes text,
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 foreign key(company_id,venue_id,line_id) references public.cellar_lines(company_id,venue_id,id),
 foreign key(company_id,product_id) references public.stock_products(company_id,id),
 check((status='active' and finished_at is null and actual_pints is null) or (status='finished' and finished_at is not null and actual_pints is not null))
);
create unique index if not exists keg_sessions_one_active_per_line on public.keg_sessions(company_id,venue_id,line_id) where status='active';
create index if not exists keg_sessions_venue_tapped_idx on public.keg_sessions(company_id,venue_id,tapped_at desc);
create table if not exists public.line_cleaning_schedules(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 line_id uuid not null,
 frequency_days integer not null default 7 check(frequency_days between 1 and 90),
 last_cleaned_at timestamptz,
 next_due_at timestamptz not null default now(),
 notes text,
 is_active boolean not null default true,
 updated_by uuid default auth.uid() references auth.users(id),
 updated_at timestamptz not null default now(),
 unique(company_id,venue_id,line_id),
 foreign key(company_id,venue_id,line_id) references public.cellar_lines(company_id,venue_id,id) on delete cascade
);
create table if not exists public.line_cleaning_logs(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 schedule_id uuid not null references public.line_cleaning_schedules(id) on delete cascade,
 line_id uuid not null,
 cleaned_at timestamptz not null default now(),
 cleaned_by uuid not null default auth.uid() references auth.users(id),
 notes text,
 foreign key(company_id,venue_id,line_id) references public.cellar_lines(company_id,venue_id,id) on delete cascade
);
create index if not exists line_cleaning_due_idx on public.line_cleaning_schedules(company_id,venue_id,next_due_at) where is_active;
create table if not exists public.cellar_temperature_settings(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 area text not null check(area in('cellar','fridge','freezer')),
 min_temperature_c numeric(5,2) not null,
 max_temperature_c numeric(5,2) not null,
 is_active boolean not null default true,
 updated_by uuid default auth.uid() references auth.users(id),
 updated_at timestamptz not null default now(),
 unique(company_id,venue_id,area),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 check(min_temperature_c<max_temperature_c)
);
create table if not exists public.cellar_temperature_logs(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 area text not null check(area in('cellar','fridge','freezer')),
 temperature_c numeric(5,2) not null check(temperature_c between -40 and 60),
 source text not null default 'manual' check(source in('manual','sensor')),
 sensor_id text,
 recorded_at timestamptz not null default now(),
 recorded_by uuid references auth.users(id),
 notes text,
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create index if not exists cellar_temp_venue_area_idx on public.cellar_temperature_logs(company_id,venue_id,area,recorded_at desc);
alter table public.cellar_lines enable row level security;
alter table public.keg_sessions enable row level security;
alter table public.line_cleaning_schedules enable row level security;
alter table public.line_cleaning_logs enable row level security;
alter table public.cellar_temperature_settings enable row level security;
alter table public.cellar_temperature_logs enable row level security;
revoke all on public.cellar_lines,public.keg_sessions,public.line_cleaning_schedules,public.line_cleaning_logs,public.cellar_temperature_settings,public.cellar_temperature_logs from anon,authenticated;
grant select on public.cellar_lines,public.keg_sessions,public.line_cleaning_schedules,public.line_cleaning_logs,public.cellar_temperature_settings,public.cellar_temperature_logs to authenticated;
grant insert,update,delete on public.cellar_temperature_settings to authenticated;
create policy "Venue members read cellar lines" on public.cellar_lines for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers manage cellar lines" on public.cellar_lines for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Venue members read keg sessions" on public.keg_sessions for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Venue members read line cleaning schedules" on public.line_cleaning_schedules for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers manage line cleaning schedules" on public.line_cleaning_schedules for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Venue members read line cleaning logs" on public.line_cleaning_logs for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Venue members read cellar temperature settings" on public.cellar_temperature_settings for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers manage cellar temperature settings" on public.cellar_temperature_settings for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Venue members read cellar temperature logs" on public.cellar_temperature_logs for select to authenticated using(private.can_access_venue(company_id,venue_id));

create or replace function private.save_cellar_line(p_company_id uuid,p_venue_id uuid,p_line_id uuid,p_line_name text,p_tap_label text)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v_role text;v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in to manage cellar lines.'; end if;
 select role into v_role from public.company_memberships where company_id=p_company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(p_company_id,p_venue_id) then raise exception 'You cannot manage cellar lines for this venue.'; end if;
 if char_length(trim(coalesce(p_line_name,''))) not between 1 and 80 then raise exception 'Enter a line or tap name.'; end if;
 if p_line_id is null then
  insert into public.cellar_lines(company_id,venue_id,line_name,tap_label,created_by) values(p_company_id,p_venue_id,trim(p_line_name),nullif(trim(p_tap_label),''),auth.uid()) returning id into v_id;
 else
  update public.cellar_lines set line_name=trim(p_line_name),tap_label=nullif(trim(p_tap_label),''),is_active=true where id=p_line_id and company_id=p_company_id and venue_id=p_venue_id returning id into v_id;
  if v_id is null then raise exception 'Cellar line not found.'; end if;
 end if;
 return v_id;
end; $function$;

create or replace function private.start_keg_session(p_company_id uuid,p_venue_id uuid,p_line_id uuid,p_product_id uuid,p_keg_size_litres numeric,p_tapped_at timestamptz default now(),p_notes text default null)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v_role text;v_id uuid;v_expected numeric;
begin
 if auth.uid() is null then raise exception 'Sign in to log a keg change.'; end if;
 select role into v_role from public.company_memberships where company_id=p_company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager','staff') or not private.can_access_venue(p_company_id,p_venue_id) then raise exception 'You cannot log keg changes for this venue.'; end if;
 if p_keg_size_litres not between 5 and 100 then raise exception 'Enter a keg size between 5 and 100 litres.'; end if;
 if not exists(select 1 from public.cellar_lines where id=p_line_id and company_id=p_company_id and venue_id=p_venue_id and is_active) then raise exception 'Choose an active line or tap.'; end if;
 if not exists(select 1 from public.stock_products where id=p_product_id and company_id=p_company_id and is_active) then raise exception 'Choose an active stock product.'; end if;
 if exists(select 1 from public.keg_sessions where company_id=p_company_id and venue_id=p_venue_id and line_id=p_line_id and status='active') then raise exception 'Finish the current keg on this line before starting another.'; end if;
 v_expected:=round(p_keg_size_litres*1000/568,2);
 insert into public.keg_sessions(company_id,venue_id,line_id,product_id,keg_size_litres,expected_pints,tapped_at,notes,created_by)
 values(p_company_id,p_venue_id,p_line_id,p_product_id,p_keg_size_litres,v_expected,coalesce(p_tapped_at,now()),left(p_notes,500),auth.uid()) returning id into v_id;
 return v_id;
end; $function$;

create or replace function private.finish_keg_session(p_session_id uuid,p_actual_pints numeric,p_notes text default null)
returns void language plpgsql security definer set search_path='' as $function$
declare v_session public.keg_sessions%rowtype;v_role text;
begin
 if auth.uid() is null then raise exception 'Sign in to finish a keg.'; end if;
 select * into v_session from public.keg_sessions where id=p_session_id for update;
 if not found then raise exception 'Keg session not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v_session.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager','staff') or not private.can_access_venue(v_session.company_id,v_session.venue_id) then raise exception 'You cannot finish kegs for this venue.'; end if;
 if v_session.status<>'active' then raise exception 'This keg has already been finished.'; end if;
 if p_actual_pints is null or p_actual_pints<0 then raise exception 'Enter the actual number of pints poured.'; end if;
 update public.keg_sessions set actual_pints=p_actual_pints,status='finished',finished_at=now(),notes=left(concat_ws(' · ',notes,nullif(trim(p_notes),'')),1000) where id=p_session_id;
end; $function$;

create or replace function private.complete_line_cleaning(p_schedule_id uuid,p_notes text default null)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v_schedule public.line_cleaning_schedules%rowtype;v_role text;v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in to record line cleaning.'; end if;
 select * into v_schedule from public.line_cleaning_schedules where id=p_schedule_id for update;
 if not found then raise exception 'Cleaning schedule not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v_schedule.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager','staff') or not private.can_access_venue(v_schedule.company_id,v_schedule.venue_id) then raise exception 'You cannot record cleaning for this venue.'; end if;
 if not v_schedule.is_active then raise exception 'This cleaning schedule is inactive.'; end if;
 insert into public.line_cleaning_logs(company_id,venue_id,schedule_id,line_id,cleaned_at,cleaned_by,notes)
 values(v_schedule.company_id,v_schedule.venue_id,v_schedule.id,v_schedule.line_id,now(),auth.uid(),left(p_notes,500)) returning id into v_id;
 update public.line_cleaning_schedules set last_cleaned_at=now(),next_due_at=now()+make_interval(days=>frequency_days),updated_by=auth.uid(),updated_at=now() where id=p_schedule_id;
 return v_id;
end; $function$;

create or replace function private.record_cellar_temperature(p_company_id uuid,p_venue_id uuid,p_area text,p_temperature_c numeric,p_source text default 'manual',p_sensor_id text default null,p_notes text default null)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v_role text;v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in to record a temperature.'; end if;
 select role into v_role from public.company_memberships where company_id=p_company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager','staff') or not private.can_access_venue(p_company_id,p_venue_id) then raise exception 'You cannot record temperatures for this venue.'; end if;
 if p_area not in('cellar','fridge','freezer') or p_temperature_c not between -40 and 60 then raise exception 'Enter a valid area and temperature.'; end if;
 if p_source not in('manual','sensor') then raise exception 'Choose a valid temperature source.'; end if;
 insert into public.cellar_temperature_logs(company_id,venue_id,area,temperature_c,source,sensor_id,recorded_by,notes)
 values(p_company_id,p_venue_id,p_area,p_temperature_c,p_source,left(p_sensor_id,100),auth.uid(),left(p_notes,500)) returning id into v_id;
 return v_id;
end; $function$;

create or replace function public.save_cellar_line(p_company_id uuid,p_venue_id uuid,p_line_id uuid,p_line_name text,p_tap_label text)
returns uuid language sql security invoker set search_path='' as $function$ select private.save_cellar_line(p_company_id,p_venue_id,p_line_id,p_line_name,p_tap_label); $function$;
create or replace function public.start_keg_session(p_company_id uuid,p_venue_id uuid,p_line_id uuid,p_product_id uuid,p_keg_size_litres numeric,p_tapped_at timestamptz default now(),p_notes text default null)
returns uuid language sql security invoker set search_path='' as $function$ select private.start_keg_session(p_company_id,p_venue_id,p_line_id,p_product_id,p_keg_size_litres,p_tapped_at,p_notes); $function$;
create or replace function public.finish_keg_session(p_session_id uuid,p_actual_pints numeric,p_notes text default null)
returns void language sql security invoker set search_path='' as $function$ select private.finish_keg_session(p_session_id,p_actual_pints,p_notes); $function$;
create or replace function public.complete_line_cleaning(p_schedule_id uuid,p_notes text default null)
returns uuid language sql security invoker set search_path='' as $function$ select private.complete_line_cleaning(p_schedule_id,p_notes); $function$;
create or replace function public.record_cellar_temperature(p_company_id uuid,p_venue_id uuid,p_area text,p_temperature_c numeric,p_source text default 'manual',p_sensor_id text default null,p_notes text default null)
returns uuid language sql security invoker set search_path='' as $function$ select private.record_cellar_temperature(p_company_id,p_venue_id,p_area,p_temperature_c,p_source,p_sensor_id,p_notes); $function$;

revoke all on function private.save_cellar_line(uuid,uuid,uuid,text,text) from public,anon,authenticated;
revoke all on function private.start_keg_session(uuid,uuid,uuid,uuid,numeric,timestamptz,text) from public,anon,authenticated;
revoke all on function private.finish_keg_session(uuid,numeric,text) from public,anon,authenticated;
revoke all on function private.complete_line_cleaning(uuid,text) from public,anon,authenticated;
revoke all on function private.record_cellar_temperature(uuid,uuid,text,numeric,text,text,text) from public,anon,authenticated;
grant execute on function private.save_cellar_line(uuid,uuid,uuid,text,text) to authenticated;
grant execute on function private.start_keg_session(uuid,uuid,uuid,uuid,numeric,timestamptz,text) to authenticated;
grant execute on function private.finish_keg_session(uuid,numeric,text) to authenticated;
grant execute on function private.complete_line_cleaning(uuid,text) to authenticated;
grant execute on function private.record_cellar_temperature(uuid,uuid,text,numeric,text,text,text) to authenticated;
revoke all on function public.save_cellar_line(uuid,uuid,uuid,text,text) from public,anon;
revoke all on function public.start_keg_session(uuid,uuid,uuid,uuid,numeric,timestamptz,text) from public,anon;
revoke all on function public.finish_keg_session(uuid,numeric,text) from public,anon;
revoke all on function public.complete_line_cleaning(uuid,text) from public,anon;
revoke all on function public.record_cellar_temperature(uuid,uuid,text,numeric,text,text,text) from public,anon;
grant execute on function public.save_cellar_line(uuid,uuid,uuid,text,text) to authenticated;
grant execute on function public.start_keg_session(uuid,uuid,uuid,uuid,numeric,timestamptz,text) to authenticated;
grant execute on function public.finish_keg_session(uuid,numeric,text) to authenticated;
grant execute on function public.complete_line_cleaning(uuid,text) to authenticated;
grant execute on function public.record_cellar_temperature(uuid,uuid,text,numeric,text,text,text) to authenticated;
