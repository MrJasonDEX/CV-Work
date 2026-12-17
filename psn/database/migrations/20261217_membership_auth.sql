-- PSN Unfriender membership foundation
-- Passwords remain in Supabase Auth; never store password hashes in application tables.
create table if not exists public.psn_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint psn_profiles_username_format check (username ~ '^[a-zA-Z0-9_]{3,24}$')
);
create unique index if not exists psn_profiles_username_lower_uidx on public.psn_profiles (lower(username));
create table if not exists public.psn_user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('owner','admin','staff','customer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.psn_plans (
  plan_key text primary key check (plan_key in ('free','pro')),
  name text not null,
  billing_interval text not null default 'month' check (billing_interval in ('month')),
  price_pence integer,
  currency text not null default 'GBP' check (currency = 'GBP'),
  is_available boolean not null default false,
  revolut_plan_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.psn_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  plan_key text not null default 'free' references public.psn_plans(plan_key),
  status text not null default 'free' check (status in ('free','pending','active','past_due','cancelled','expired')),
  provider text not null default 'revolut' check (provider in ('revolut')),
  provider_customer_id text,
  provider_subscription_id text unique,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.psn_plans(plan_key,name,billing_interval,price_pence,currency,is_available)
values ('free','Free','month',0,'GBP',true),('pro','Pro Monthly','month',null,'GBP',false)
on conflict (plan_key) do nothing;
create or replace function public.psn_handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare requested_username text;
begin
  requested_username := coalesce(new.raw_user_meta_data ->> 'username','');
  if requested_username !~ '^[a-zA-Z0-9_]{3,24}$' then requested_username := 'player_' || substr(replace(new.id::text,'-',''),1,10); end if;
  insert into public.psn_profiles(user_id,username) values(new.id,requested_username) on conflict (user_id) do nothing;
  insert into public.psn_user_roles(user_id,role) values(new.id,'customer') on conflict (user_id) do nothing;
  insert into public.psn_subscriptions(user_id,plan_key,status) values(new.id,'free','free') on conflict (user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists psn_on_auth_user_created on auth.users;
create trigger psn_on_auth_user_created after insert on auth.users for each row execute function public.psn_handle_new_user();
insert into public.psn_profiles(user_id,username)
select u.id, case when u.email='jasongillam6@gmail.com' then 'jason_gillan' else 'player_'||substr(replace(u.id::text,'-',''),1,10) end from auth.users u
on conflict (user_id) do nothing;
insert into public.psn_user_roles(user_id,role)
select u.id,case when u.email='jasongillam6@gmail.com' then 'owner' else 'customer' end from auth.users u
on conflict (user_id) do update set role=excluded.role,updated_at=now() where public.psn_user_roles.role='customer';
insert into public.psn_subscriptions(user_id,plan_key,status) select u.id,'free','free' from auth.users u on conflict (user_id) do nothing;
alter table public.psn_profiles enable row level security;
alter table public.psn_user_roles enable row level security;
alter table public.psn_plans enable row level security;
alter table public.psn_subscriptions enable row level security;
drop policy if exists "Users can view own PSN profile" on public.psn_profiles;
create policy "Users can view own PSN profile" on public.psn_profiles for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Users can update own PSN profile" on public.psn_profiles;
create policy "Users can update own PSN profile" on public.psn_profiles for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
drop policy if exists "Users can view own PSN role" on public.psn_user_roles;
create policy "Users can view own PSN role" on public.psn_user_roles for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Available plans are readable" on public.psn_plans;
create policy "Available plans are readable" on public.psn_plans for select to authenticated using (is_available=true);
drop policy if exists "Users can view own PSN subscription" on public.psn_subscriptions;
create policy "Users can view own PSN subscription" on public.psn_subscriptions for select to authenticated using ((select auth.uid())=user_id);
revoke all on public.psn_user_roles from anon,authenticated;
grant select on public.psn_user_roles to authenticated;
revoke insert,delete on public.psn_profiles from anon,authenticated;
grant select,update on public.psn_profiles to authenticated;
revoke all on public.psn_subscriptions from anon,authenticated;
grant select on public.psn_subscriptions to authenticated;
revoke all on public.psn_plans from anon,authenticated;
grant select on public.psn_plans to authenticated;
