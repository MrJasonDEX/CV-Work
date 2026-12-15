-- TavernStack platform owner control centre and customer trials
create table if not exists public.platform_admins(user_id uuid primary key references auth.users(id) on delete cascade,created_at timestamptz not null default now());
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon,authenticated;
grant select on public.platform_admins to authenticated;
insert into public.platform_admins(user_id) select id from auth.users where lower(email)='jasongillam6@gmail.com' on conflict do nothing;
create or replace function private.is_platform_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.platform_admins where user_id=(select auth.uid())) $$;
revoke all on function private.is_platform_admin() from public;
grant execute on function private.is_platform_admin() to authenticated;
drop policy if exists platform_admins_self_read on public.platform_admins;
create policy platform_admins_self_read on public.platform_admins for select to authenticated using(user_id=(select auth.uid()));
create table if not exists public.platform_settings(id boolean primary key default true check(id=true),payment_provider text not null default 'manual' check(payment_provider in('manual','revolut')),revolut_merchant_account_id text,revolut_environment text not null default 'sandbox' check(revolut_environment in('sandbox','production')),revolut_checkout_url text,billing_contact_email text,updated_at timestamptz not null default now(),updated_by uuid references auth.users(id));
alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from anon,authenticated;
grant select,insert,update on public.platform_settings to authenticated;
drop policy if exists platform_settings_platform_admin on public.platform_settings;
create policy platform_settings_platform_admin on public.platform_settings for all to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
create table if not exists public.subscription_plans(code text primary key,name text not null,monthly_price_pence integer not null default 0 check(monthly_price_pence>=0),annual_price_pence integer not null default 0 check(annual_price_pence>=0),venue_limit integer not null default 1 check(venue_limit>=1),description text,active boolean not null default true,sort_order integer not null default 0,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
alter table public.subscription_plans enable row level security;
grant select,insert,update,delete on public.subscription_plans to authenticated;
drop policy if exists subscription_plans_platform_admin on public.subscription_plans;
create policy subscription_plans_platform_admin on public.subscription_plans for all to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
insert into public.subscription_plans(code,name,monthly_price_pence,annual_price_pence,venue_limit,description,sort_order) values('starter','Starter',3900,39000,1,'Core pub operations for one venue.',1),('professional','Professional',7900,79000,1,'Workforce, payroll, finance and compliance.',2),('enterprise','Enterprise',14900,149000,5,'Multi-venue management and head-office controls.',3) on conflict(code) do update set name=excluded.name,monthly_price_pence=excluded.monthly_price_pence,annual_price_pence=excluded.annual_price_pence,venue_limit=excluded.venue_limit,description=excluded.description,sort_order=excluded.sort_order,updated_at=now();
alter table public.subscription_accounts add column if not exists trial_started_at timestamptz,add column if not exists subscription_started_at timestamptz,add column if not exists current_period_end timestamptz,add column if not exists cancelled_at timestamptz,add column if not exists admin_notes text,add column if not exists billing_provider text not null default 'manual';
drop policy if exists subscription_accounts_platform_admin on public.subscription_accounts;
create policy subscription_accounts_platform_admin on public.subscription_accounts for all to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
drop policy if exists workspaces_platform_admin_read on public.workspaces;
create policy workspaces_platform_admin_read on public.workspaces for select to authenticated using(private.is_platform_admin());
drop policy if exists venues_platform_admin_read on public.venues;
create policy venues_platform_admin_read on public.venues for select to authenticated using(private.is_platform_admin());
create or replace function private.platform_create_customer_workspace(p_company_name text,p_venue_name text,p_owner_email text,p_plan_code text default 'starter',p_trial_days integer default 14,p_venue_limit integer default 1,p_admin_notes text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user_id uuid;v_workspace_id uuid;v_venue_id uuid;v_plan public.subscription_plans%rowtype;v_days integer:=greatest(0,least(coalesce(p_trial_days,14),90));
begin
if not private.is_platform_admin() then raise exception 'Platform administrator access required';end if;
if nullif(trim(p_company_name),'') is null or nullif(trim(p_venue_name),'') is null then raise exception 'Company and first venue names are required';end if;
select id into v_user_id from auth.users where lower(email)=lower(trim(p_owner_email)) limit 1;
if v_user_id is null then raise exception 'No registered TavernStack account found for that email. Ask the owner to register first.';end if;
select * into v_plan from public.subscription_plans where code=p_plan_code and active=true;
if not found then raise exception 'Choose an active subscription plan';end if;
if exists(select 1 from public.workspace_members where user_id=v_user_id) then raise exception 'This account already belongs to a workspace. Use subscription management for an existing customer.';end if;
insert into public.workspaces(name,created_by) values(trim(p_company_name),v_user_id) returning id into v_workspace_id;
insert into public.venues(workspace_id,name) values(v_workspace_id,trim(p_venue_name)) returning id into v_venue_id;
insert into public.workspace_members(workspace_id,user_id,role,email) values(v_workspace_id,v_user_id,'owner',lower(trim(p_owner_email)));
insert into public.subscription_accounts(workspace_id,plan_code,status,trial_started_at,trial_ends_at,billing_email,venue_limit,admin_notes,billing_provider)
values(v_workspace_id,p_plan_code,case when v_days>0 then 'trial' else 'active' end,case when v_days>0 then now() else null end,case when v_days>0 then now()+make_interval(days=>v_days) else null end,lower(trim(p_owner_email)),greatest(1,coalesce(p_venue_limit,v_plan.venue_limit)),p_admin_notes,'manual');
return jsonb_build_object('workspace_id',v_workspace_id,'venue_id',v_venue_id,'owner_user_id',v_user_id,'trial_days',v_days);
end;$$;
revoke all on function private.platform_create_customer_workspace(text,text,text,text,integer,integer,text) from public,anon;
grant execute on function private.platform_create_customer_workspace(text,text,text,text,integer,integer,text) to authenticated;
create or replace function public.platform_create_customer_workspace(p_company_name text,p_venue_name text,p_owner_email text,p_plan_code text default 'starter',p_trial_days integer default 14,p_venue_limit integer default 1,p_admin_notes text default null)
returns jsonb language sql security invoker set search_path=''
as $$ select private.platform_create_customer_workspace(p_company_name,p_venue_name,p_owner_email,p_plan_code,p_trial_days,p_venue_limit,p_admin_notes) $$;
revoke all on function public.platform_create_customer_workspace(text,text,text,text,integer,integer,text) from public,anon;
grant execute on function public.platform_create_customer_workspace(text,text,text,text,integer,integer,text) to authenticated;
