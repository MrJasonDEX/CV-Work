-- TavernStack specialist AI processing foundation.
-- Raw source text and model output are not retained in the usage log.
alter table public.stocktake_lines add column if not exists location_breakdown jsonb not null default '[]'::jsonb;
create table if not exists public.ai_processing_jobs (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete set null,
 user_id uuid not null references auth.users(id) on delete cascade,
 task text not null check (task in ('stock_import','order_import','catalogue_import','invoice_reader','rota_import','document_reader','incident_structuring','maintenance_classification','announcement_writer','event_copy','feedback_classifier','report_summary','checklist_generator')),
 provider text not null check (provider in ('openai','gemini')),
 model text not null,
 input_chars integer not null default 0 check (input_chars between 0 and 30000),
 input_tokens integer, output_tokens integer,
 status text not null default 'completed' check (status in ('completed','failed')),
 created_at timestamptz not null default now()
);
create index if not exists ai_processing_jobs_user_created_idx on public.ai_processing_jobs (workspace_id,user_id,created_at desc);
create index if not exists ai_processing_jobs_venue_created_idx on public.ai_processing_jobs (workspace_id,venue_id,created_at desc);
alter table public.ai_processing_jobs enable row level security;
grant select, insert on public.ai_processing_jobs to authenticated;
drop policy if exists ai_processing_jobs_read_own on public.ai_processing_jobs;
create policy ai_processing_jobs_read_own on public.ai_processing_jobs for select to authenticated using (private.is_member(workspace_id) and user_id=(select auth.uid()));
drop policy if exists ai_processing_jobs_insert_own on public.ai_processing_jobs;
create policy ai_processing_jobs_insert_own on public.ai_processing_jobs for insert to authenticated with check (private.is_member(workspace_id) and user_id=(select auth.uid()) and (venue_id is null or exists(select 1 from public.venues v where v.id=venue_id and v.workspace_id=workspace_id)));
