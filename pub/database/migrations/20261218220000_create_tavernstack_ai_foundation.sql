create table if not exists public.workspace_ai_settings (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  enabled boolean not null default false,
  provider text not null default 'openai' check (provider in ('openai','gemini')),
  model text,
  daily_task_limit integer not null default 30 check (daily_task_limit between 1 and 200),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table public.workspace_ai_settings enable row level security;
grant select, insert, update on public.workspace_ai_settings to authenticated;
create policy workspace_ai_settings_select_members on public.workspace_ai_settings
  for select to authenticated using (private.is_workspace_member(workspace_id));
create policy workspace_ai_settings_manager_write on public.workspace_ai_settings
  for all to authenticated
  using (private.has_workspace_role(workspace_id,array['owner','admin','manager']))
  with check (private.has_workspace_role(workspace_id,array['owner','admin','manager']));

create table if not exists public.workspace_ai_task_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  task_type text not null check (task_type in ('stock_delivery','product_catalogue','supplier_invoice','rota','compliance_schedule','maintenance_incident','management_report','customer_feedback')),
  provider text not null check (provider in ('openai','gemini')),
  model text not null,
  status text not null default 'processing' check (status in ('processing','ready_for_review','failed')),
  input_hash text not null check (input_hash ~ '^[0-9a-f]{64}$'),
  result_json jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists workspace_ai_task_runs_workspace_created_idx
  on public.workspace_ai_task_runs(workspace_id,created_at desc);
create index if not exists workspace_ai_task_runs_user_created_idx
  on public.workspace_ai_task_runs(user_id,created_at desc);
alter table public.workspace_ai_task_runs enable row level security;
grant select on public.workspace_ai_task_runs to authenticated;
create policy workspace_ai_task_runs_select_own_or_manager on public.workspace_ai_task_runs
  for select to authenticated using (
    user_id=(select auth.uid())
    or private.has_workspace_role(workspace_id,array['owner','admin','manager'])
  );
