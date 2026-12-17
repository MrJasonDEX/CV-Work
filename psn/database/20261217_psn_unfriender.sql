-- PSN Unfriender v1: isolated tables and private credential storage.
-- Apply to the personal AllJason Supabase project only.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;
create table if not exists private.psn_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  encrypted_npsso text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on private.psn_credentials from public, anon, authenticated;
grant select, insert, update, delete on private.psn_credentials to service_role;
create table if not exists public.psn_friends (
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id text not null, online_id text not null, display_name text, avatar_url text,
  is_kept boolean not null default false, note text not null default '', tags text[] not null default '{}',
  last_seen_at timestamptz not null default now(), removed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key(user_id,profile_id)
);
create index if not exists psn_friends_user_online_idx on public.psn_friends(user_id,online_id);
create index if not exists psn_friends_user_kept_idx on public.psn_friends(user_id,is_kept);
create table if not exists public.psn_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  whitelist_patterns text[] not null default '{}', theme text not null default 'dark' check(theme in ('dark','light')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.psn_backups (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, friend_count integer not null default 0 check(friend_count>=0), snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists psn_backups_user_created_idx on public.psn_backups(user_id,created_at desc);
create table if not exists public.psn_activity (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check(event_type in ('connected','synced','friend_removed','backup_created','backup_restored','settings_updated','disconnected')),
  message text not null, metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
create index if not exists psn_activity_user_created_idx on public.psn_activity(user_id,created_at desc);
alter table public.psn_friends enable row level security;
alter table public.psn_settings enable row level security;
alter table public.psn_backups enable row level security;
alter table public.psn_activity enable row level security;
create policy "Users manage their own PSN friends" on public.psn_friends for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy "Users manage their own PSN settings" on public.psn_settings for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy "Users manage their own PSN backups" on public.psn_backups for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy "Users read their own PSN activity" on public.psn_activity for select to authenticated using((select auth.uid())=user_id);
create policy "Users insert their own PSN activity" on public.psn_activity for insert to authenticated with check((select auth.uid())=user_id);
grant select,insert,update,delete on public.psn_friends,public.psn_settings,public.psn_backups to authenticated;
grant select,insert on public.psn_activity to authenticated;


-- Credential records are stored in the exposed public schema only because
-- PostgREST service-role access is used by the Edge Function. RLS is enabled
-- and all browser roles are explicitly denied table privileges.
create table if not exists public.psn_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  encrypted_npsso text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.psn_credentials enable row level security;
revoke all on public.psn_credentials from public, anon, authenticated;
grant select, insert, update, delete on public.psn_credentials to service_role;
