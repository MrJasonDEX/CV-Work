-- Portfolio projects and privacy-conscious aggregate analytics.
create table if not exists public.cv_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 140),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  category text not null default 'software',
  summary text not null check (length(trim(summary)) between 10 and 500),
  description text,
  status_label text,
  live_url text,
  repository_url text,
  sort_order integer not null default 0,
  is_featured boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cv_projects_live_url_https check (live_url is null or live_url ~ '^https://'),
  constraint cv_projects_repository_url_https check (repository_url is null or repository_url ~ '^https://')
);
alter table public.cv_projects enable row level security;
grant select on public.cv_projects to anon, authenticated;
grant insert, update, delete on public.cv_projects to authenticated;
drop policy if exists "Public reads published projects" on public.cv_projects;
create policy "Public reads published projects" on public.cv_projects for select to anon, authenticated
using (is_published or ((select auth.jwt())->>'email' = 'jasongillam6@gmail.com'));
drop policy if exists "Jason inserts projects" on public.cv_projects;
create policy "Jason inserts projects" on public.cv_projects for insert to authenticated
with check ((select auth.jwt())->>'email' = 'jasongillam6@gmail.com');
drop policy if exists "Jason updates projects" on public.cv_projects;
create policy "Jason updates projects" on public.cv_projects for update to authenticated
using ((select auth.jwt())->>'email' = 'jasongillam6@gmail.com')
with check ((select auth.jwt())->>'email' = 'jasongillam6@gmail.com');
drop policy if exists "Jason deletes projects" on public.cv_projects;
create policy "Jason deletes projects" on public.cv_projects for delete to authenticated
using ((select auth.jwt())->>'email' = 'jasongillam6@gmail.com');

create table if not exists public.cv_analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null check (event_name in ('page_view','cv_download','project_click','contact_click')),
  page_path text not null check (length(page_path) <= 240),
  referrer_domain text check (referrer_domain is null or length(referrer_domain) <= 180),
  created_at timestamptz not null default now()
);
create index if not exists cv_analytics_events_created_at_idx on public.cv_analytics_events (created_at desc);
create index if not exists cv_analytics_events_event_name_idx on public.cv_analytics_events (event_name, created_at desc);
alter table public.cv_analytics_events enable row level security;
grant insert on public.cv_analytics_events to anon, authenticated;
grant select on public.cv_analytics_events to authenticated;
drop policy if exists "Visitors record anonymous portfolio events" on public.cv_analytics_events;
create policy "Visitors record anonymous portfolio events" on public.cv_analytics_events for insert to anon, authenticated
with check (
  event_name in ('page_view','cv_download','project_click','contact_click')
  and length(page_path) between 1 and 240
  and (referrer_domain is null or length(referrer_domain) <= 180)
);
drop policy if exists "Jason reads portfolio analytics" on public.cv_analytics_events;
create policy "Jason reads portfolio analytics" on public.cv_analytics_events for select to authenticated
using ((select auth.jwt())->>'email' = 'jasongillam6@gmail.com');
