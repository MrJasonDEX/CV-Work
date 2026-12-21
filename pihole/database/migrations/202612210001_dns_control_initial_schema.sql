-- DNS Control: initial data model
-- Apply to the dedicated Supabase project used by CV-Work.

create table if not exists public.dns_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Home network' check (char_length(btrim(name)) between 2 and 100),
  provider text not null default 'unconfigured' check (provider in ('unconfigured','pihole','adguard','nextdns','custom')),
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);

create table if not exists public.dns_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  device_type text not null default 'other' check (device_type in ('phone','tablet','computer','tv','console','router','other')),
  identifier text,
  is_enabled boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dns_domain_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  domain text not null check (char_length(domain) between 1 and 253),
  rule_type text not null check (rule_type in ('allow','block')),
  source text not null default 'manual' check (source in ('manual','list','import')),
  notes text,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, domain)
);

create table if not exists public.dns_query_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  domain text not null check (char_length(domain) between 1 and 253),
  client_label text,
  action text not null check (action in ('allowed','blocked','cached','error')),
  queried_at timestamptz not null default now()
);

create index if not exists dns_devices_user_updated_idx on public.dns_devices(user_id, updated_at desc);
create index if not exists dns_rules_user_type_domain_idx on public.dns_domain_rules(user_id, rule_type, domain);
create index if not exists dns_query_logs_user_time_idx on public.dns_query_logs(user_id, queried_at desc);
create index if not exists dns_query_logs_user_action_idx on public.dns_query_logs(user_id, action, queried_at desc);

alter table public.dns_profiles enable row level security;
alter table public.dns_devices enable row level security;
alter table public.dns_domain_rules enable row level security;
alter table public.dns_query_logs enable row level security;

grant select, insert, update, delete on public.dns_profiles to authenticated;
grant select, insert, update, delete on public.dns_devices to authenticated;
grant select, insert, update, delete on public.dns_domain_rules to authenticated;
grant select, insert, delete on public.dns_query_logs to authenticated;
grant usage, select on sequence public.dns_query_logs_id_seq to authenticated;

create policy "Users manage own DNS profile" on public.dns_profiles
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "Users manage own DNS devices" on public.dns_devices
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "Users manage own DNS rules" on public.dns_domain_rules
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "Users read own DNS query logs" on public.dns_query_logs
for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users insert own DNS query logs" on public.dns_query_logs
for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users delete own DNS query logs" on public.dns_query_logs
for delete to authenticated using ((select auth.uid()) = user_id);
