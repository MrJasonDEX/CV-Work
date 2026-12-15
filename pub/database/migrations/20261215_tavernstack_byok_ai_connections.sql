-- Workspace-level Bring Your Own AI provider credentials.
-- API keys are encrypted by the authenticated Edge Function before they reach this table.
create table if not exists public.ai_provider_connections (
 workspace_id uuid primary key references public.workspaces(id) on delete cascade,
 provider text not null check (provider in ('openai','gemini','anthropic')),
 model text not null,
 encrypted_api_key text not null,
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default now()
);
alter table public.ai_provider_connections enable row level security;
revoke all on public.ai_provider_connections from anon, authenticated;
grant select,insert,update,delete on public.ai_provider_connections to authenticated;
drop policy if exists ai_provider_connections_owner_read on public.ai_provider_connections;
create policy ai_provider_connections_owner_read on public.ai_provider_connections for select to authenticated using (private.has_role(workspace_id,array['owner','admin']::text[]));
drop policy if exists ai_provider_connections_owner_insert on public.ai_provider_connections;
create policy ai_provider_connections_owner_insert on public.ai_provider_connections for insert to authenticated with check (private.has_role(workspace_id,array['owner','admin']::text[]) and updated_by=(select auth.uid()));
drop policy if exists ai_provider_connections_owner_update on public.ai_provider_connections;
create policy ai_provider_connections_owner_update on public.ai_provider_connections for update to authenticated using (private.has_role(workspace_id,array['owner','admin']::text[])) with check (private.has_role(workspace_id,array['owner','admin']::text[]) and updated_by=(select auth.uid()));
drop policy if exists ai_provider_connections_owner_delete on public.ai_provider_connections;
create policy ai_provider_connections_owner_delete on public.ai_provider_connections for delete to authenticated using (private.has_role(workspace_id,array['owner','admin']::text[]));
