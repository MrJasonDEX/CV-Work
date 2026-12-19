-- Platform-wide owner access, subscription catalogue and per-workspace subscription records.
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'owner' check (role in ('owner','admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
drop policy if exists "Platform admins can read own admin record" on public.platform_admins;
create policy "Platform admins can read own admin record" on public.platform_admins
for select to authenticated using (user_id = (select auth.uid()));
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(), name text not null unique, description text,
  price_amount integer not null default 0 check (price_amount >= 0),
  currency text not null default 'gbp', billing_interval text not null default 'month' check (billing_interval in ('month','year','one_time')),
  trial_days integer not null default 0 check (trial_days between 0 and 365), features jsonb not null default '[]'::jsonb,
  is_active boolean not null default true, sort_order integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.subscription_plans enable row level security;
drop policy if exists "Authenticated users can view active plans" on public.subscription_plans;
create policy "Authenticated users can view active plans" on public.subscription_plans for select to authenticated
using (is_active = true or exists (select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
drop policy if exists "Platform admins manage plans" on public.subscription_plans;
create policy "Platform admins manage plans" on public.subscription_plans for all to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active))
with check (exists (select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
create table if not exists public.workspace_subscriptions (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
  plan_id uuid references public.subscription_plans(id) on delete set null,
  status text not null default 'trialing' check (status in ('trialing','active','past_due','cancelled','expired','incomplete','comped')),
  billing_provider text not null default 'manual' check (billing_provider in ('manual','stripe')),
  billing_email text, started_at timestamptz not null default now(), trial_ends_at timestamptz,
  current_period_start timestamptz, current_period_end timestamptz, cancel_at_period_end boolean not null default false,
  cancelled_at timestamptz, stripe_customer_id text unique, stripe_subscription_id text unique, admin_notes text,
  created_by uuid references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.workspace_subscriptions enable row level security;
drop policy if exists "Workspace members can view their subscription" on public.workspace_subscriptions;
create policy "Workspace members can view their subscription" on public.workspace_subscriptions for select to authenticated
using (exists (select 1 from public.workspace_members wm where wm.workspace_id=workspace_subscriptions.workspace_id and wm.user_id=(select auth.uid()) and wm.status='active'));
drop policy if exists "Platform admins manage subscriptions" on public.workspace_subscriptions;
create policy "Platform admins manage subscriptions" on public.workspace_subscriptions for all to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active))
with check (exists (select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
create table if not exists public.platform_audit_log (
  id bigint generated always as identity primary key, actor_user_id uuid references auth.users(id),
  action text not null, entity_type text not null, entity_id text, details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.platform_audit_log enable row level security;
drop policy if exists "Platform admins can read platform audit log" on public.platform_audit_log;
create policy "Platform admins can read platform audit log" on public.platform_audit_log for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
drop policy if exists "Platform admins can view all workspaces" on public.workspaces;
create policy "Platform admins can view all workspaces" on public.workspaces for select to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
grant select on public.platform_admins to authenticated;
grant select,insert,update,delete on public.subscription_plans to authenticated;
grant select,insert,update,delete on public.workspace_subscriptions to authenticated;
grant select on public.platform_audit_log, public.workspaces to authenticated;
grant usage,select on sequence public.platform_audit_log_id_seq to authenticated;
insert into public.platform_admins(user_id,email,role,is_active)
select id,lower(email),'owner',true from auth.users where lower(email)=lower('jasongillam6@gmail.com')
on conflict(user_id) do update set email=excluded.email,role='owner',is_active=true;
insert into public.subscription_plans(name,description,price_amount,currency,billing_interval,trial_days,features,sort_order)
values
('Starter','Core pub operations for one venue',1900,'gbp','month',14,'["Stock control","Orders","Shift checklists","Handovers"]'::jsonb,10),
('Professional','Advanced team and management tools',4900,'gbp','month',14,'["Everything in Starter","Rota and leave","Maintenance","Compliance","Management reports"]'::jsonb,20),
('Multi-site','For operators managing multiple venues',9900,'gbp','month',14,'["Everything in Professional","Multi-venue oversight","Central administration"]'::jsonb,30)
on conflict(name) do nothing;
