-- Secure third-party integration foundation.
create table if not exists public.integration_connections (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 provider text not null check (provider in ('xero','quickbooks','square','epos_now','google_workspace','eventbrite','deputy')),
 status text not null default 'disconnected' check (status in ('pending','connected','error','disconnected','revoked')),
 external_account_id text, external_account_name text, scopes text[] not null default '{}',
 connected_by uuid references auth.users(id) on delete set null, connected_at timestamptz,
 last_sync_at timestamptz, last_error text, metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(workspace_id,provider)
);
create index if not exists integration_connections_workspace_idx on public.integration_connections(workspace_id,status);
alter table public.integration_connections enable row level security;
revoke all on public.integration_connections from anon;
grant select,insert,update,delete on public.integration_connections to authenticated;
drop policy if exists integration_connections_member_read on public.integration_connections;
create policy integration_connections_member_read on public.integration_connections for select to authenticated using (exists(select 1 from public.workspace_members wm where wm.workspace_id=integration_connections.workspace_id and wm.user_id=(select auth.uid())));
drop policy if exists integration_connections_admin_insert on public.integration_connections;
create policy integration_connections_admin_insert on public.integration_connections for insert to authenticated with check (private.has_role(workspace_id,array['owner','admin']::text[]) and (connected_by is null or connected_by=(select auth.uid())));
drop policy if exists integration_connections_admin_update on public.integration_connections;
create policy integration_connections_admin_update on public.integration_connections for update to authenticated using (private.has_role(workspace_id,array['owner','admin']::text[])) with check (private.has_role(workspace_id,array['owner','admin']::text[]));
drop policy if exists integration_connections_admin_delete on public.integration_connections;
create policy integration_connections_admin_delete on public.integration_connections for delete to authenticated using (private.has_role(workspace_id,array['owner','admin']::text[]));
create table if not exists public.integration_credentials (
 connection_id uuid primary key references public.integration_connections(id) on delete cascade,
 access_token_ciphertext text not null, refresh_token_ciphertext text, expires_at timestamptz,
 token_type text, updated_at timestamptz not null default now()
);
alter table public.integration_credentials enable row level security;
revoke all on public.integration_credentials from anon,authenticated;
grant all on public.integration_credentials to service_role;
create table if not exists public.integration_oauth_states (
 state_hash text primary key, workspace_id uuid not null references public.workspaces(id) on delete cascade,
 provider text not null, user_id uuid not null references auth.users(id) on delete cascade,
 redirect_uri text not null, expires_at timestamptz not null, created_at timestamptz not null default now()
);
alter table public.integration_oauth_states enable row level security;
revoke all on public.integration_oauth_states from anon,authenticated;
grant all on public.integration_oauth_states to service_role;
create table if not exists public.integration_sync_runs (
 id uuid primary key default gen_random_uuid(), connection_id uuid not null references public.integration_connections(id) on delete cascade,
 workspace_id uuid not null references public.workspaces(id) on delete cascade, provider text not null,
 operation text not null, status text not null check (status in ('started','succeeded','failed','cancelled')),
 records_read integer not null default 0, records_written integer not null default 0, summary text,
 started_at timestamptz not null default now(), finished_at timestamptz
);
create index if not exists integration_sync_runs_workspace_idx on public.integration_sync_runs(workspace_id,started_at desc);
alter table public.integration_sync_runs enable row level security;
revoke all on public.integration_sync_runs from anon;
grant select on public.integration_sync_runs to authenticated;
grant all on public.integration_sync_runs to service_role;
drop policy if exists integration_sync_runs_member_read on public.integration_sync_runs;
create policy integration_sync_runs_member_read on public.integration_sync_runs for select to authenticated using (exists(select 1 from public.workspace_members wm where wm.workspace_id=integration_sync_runs.workspace_id and wm.user_id=(select auth.uid())));
