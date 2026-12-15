create table if not exists public.ai_usage_events (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 model text not null,
 request_chars integer not null default 0 check(request_chars between 0 and 1200),
 created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_window_idx on public.ai_usage_events(workspace_id,user_id,created_at desc);
alter table public.ai_usage_events enable row level security;
grant select,insert on public.ai_usage_events to authenticated;
drop policy if exists ai_usage_read_own on public.ai_usage_events;
create policy ai_usage_read_own on public.ai_usage_events for select to authenticated using(private.is_member(workspace_id) and user_id=(select auth.uid()));
drop policy if exists ai_usage_insert_own on public.ai_usage_events;
create policy ai_usage_insert_own on public.ai_usage_events for insert to authenticated with check(private.is_member(workspace_id) and user_id=(select auth.uid()));
