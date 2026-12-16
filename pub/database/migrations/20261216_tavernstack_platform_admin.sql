-- TavernStack Phase 13: private platform administration, trial controls and access requests.
create table if not exists public.platform_admins(user_id uuid primary key references auth.users(id) on delete cascade,active boolean not null default true,created_at timestamptz not null default now());
create or replace function private.is_platform_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.platform_admins a where a.user_id=(select auth.uid()) and a.active=true); $$;
revoke all on function private.is_platform_admin() from public,anon;
grant execute on function private.is_platform_admin() to authenticated;
create table if not exists public.platform_company_controls(company_id uuid primary key references public.companies(id) on delete cascade,plan_key text not null default 'trial' check(plan_key in('trial','starter','professional','multi_venue','enterprise')),trial_ends_at timestamptz,is_paused boolean not null default false,paused_at timestamptz,max_venues integer not null default 1 check(max_venues between 1 and 1000),max_members integer not null default 5 check(max_members between 1 and 10000),internal_notes text,updated_by uuid references auth.users(id),updated_at timestamptz not null default now());
create table if not exists public.platform_access_requests(id uuid primary key default gen_random_uuid(),contact_name text not null check(char_length(trim(contact_name)) between 2 and 120),email text not null check(email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),company_name text not null check(char_length(trim(company_name)) between 2 and 160),venue_count integer not null default 1 check(venue_count between 1 and 1000),message text,status text not null default 'new' check(status in('new','contacted','approved','rejected','spam')),source text not null default 'website',reviewed_by uuid references auth.users(id),reviewed_at timestamptz,created_at timestamptz not null default now());
create index if not exists platform_access_requests_status_idx on public.platform_access_requests(status,created_at desc);
create table if not exists public.platform_audit_log(id uuid primary key default gen_random_uuid(),actor_user_id uuid references auth.users(id),action text not null,target_type text not null,target_id uuid,details jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
create index if not exists platform_audit_log_created_idx on public.platform_audit_log(created_at desc);
alter table public.platform_admins enable row level security;alter table public.platform_company_controls enable row level security;alter table public.platform_access_requests enable row level security;alter table public.platform_audit_log enable row level security;
revoke all on public.platform_admins,public.platform_company_controls,public.platform_access_requests,public.platform_audit_log from anon,authenticated;
grant select on public.platform_admins to authenticated;
grant select,insert,update,delete on public.platform_company_controls,public.platform_access_requests,public.platform_audit_log to authenticated;
create policy platform_admin_self_read on public.platform_admins for select to authenticated using(user_id=(select auth.uid()) and active=true);
create policy platform_controls_admin_all on public.platform_company_controls for all to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy platform_requests_admin_all on public.platform_access_requests for all to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create policy platform_audit_admin_read on public.platform_audit_log for select to authenticated using(private.is_platform_admin());
create policy platform_audit_admin_insert on public.platform_audit_log for insert to authenticated with check(private.is_platform_admin() and actor_user_id=(select auth.uid()));
create policy platform_admins_read_companies on public.companies for select to authenticated using(private.is_platform_admin());
create policy platform_admins_read_venues on public.venues for select to authenticated using(private.is_platform_admin());
-- Bootstrap the sole active workspace owner as the initial platform founder account.
insert into public.platform_admins(user_id) select (array_agg(user_id))[1] from public.company_memberships where role='owner' and status='active' having count(*)=1 on conflict(user_id) do nothing;
insert into public.platform_company_controls(company_id,plan_key,trial_ends_at,max_venues,max_members) select id,'trial',now()+interval '30 days',1,5 from public.companies on conflict(company_id) do nothing;
-- Anonymous website requests are inserted only by the rate-limited Edge Function.
create table if not exists public.platform_access_request_limits (
 id uuid primary key default gen_random_uuid(), ip_hash text not null, window_started_at timestamptz not null,
 request_count integer not null default 1, unique(ip_hash,window_started_at)
);
alter table public.platform_access_request_limits enable row level security;
revoke all on public.platform_access_request_limits from anon,authenticated;
