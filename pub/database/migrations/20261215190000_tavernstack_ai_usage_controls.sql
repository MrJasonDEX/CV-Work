-- Configurable workspace AI usage limits and owner/admin usage visibility.
alter table public.ai_provider_connections add column if not exists daily_limit integer not null default 250 check (daily_limit between 1 and 10000);
drop policy if exists ai_processing_jobs_admin_read_workspace on public.ai_processing_jobs;
create policy ai_processing_jobs_admin_read_workspace on public.ai_processing_jobs for select to authenticated using (private.has_role(workspace_id,array['owner','admin']::text[]));
