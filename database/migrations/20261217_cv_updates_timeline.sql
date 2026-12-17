-- Public development timeline with owner-managed publishing.
create table if not exists public.cv_updates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  category text not null default 'build',
  summary text not null,
  details text,
  happened_at date not null default current_date,
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.cv_updates enable row level security;
revoke all on public.cv_updates from public;
grant select on public.cv_updates to anon, authenticated;
grant insert, update, delete on public.cv_updates to authenticated;

drop policy if exists "Public reads published updates" on public.cv_updates;
create policy "Public reads published updates" on public.cv_updates for select to anon, authenticated
using (is_published or ((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');

drop policy if exists "Jason inserts updates" on public.cv_updates;
create policy "Jason inserts updates" on public.cv_updates for insert to authenticated
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');

drop policy if exists "Jason updates updates" on public.cv_updates;
create policy "Jason updates updates" on public.cv_updates for update to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com')
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');

drop policy if exists "Jason deletes updates" on public.cv_updates;
create policy "Jason deletes updates" on public.cv_updates for delete to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');

create index if not exists cv_updates_public_timeline_idx
on public.cv_updates (is_published, happened_at desc, sort_order asc);

-- Rollback:
-- drop table if exists public.cv_updates;

insert into public.cv_updates (title,slug,category,summary,details,happened_at,sort_order,is_published)
values
('A clearer portfolio experience','clearer-portfolio-experience','release','Retired the JG Lab overlay and moved the focus back to professional work, practical demonstrations and project stories.','The portfolio now has a dedicated selected-work experience instead of a separate experimental overlay. The existing visual identity and homepage structure were retained, and the games remain available as optional interactive demonstrations.',date '2026-12-17',1,true),
('Project case studies are now database-managed','database-managed-case-studies','build','Added individual project case-study pages with editable technical breakdowns and technology stacks.','Each published project can now explain the problem, approach, architecture, personal contribution, current outcomes and lessons learned. The content is managed through the private admin panel and loaded from Supabase. Case-study pages also include dynamic social metadata and structured data.',date '2026-12-17',2,true),
('A public development log','public-development-log','build','Added a live development timeline so visitors can see meaningful improvements and project milestones.','Development updates are stored in Supabase, can be published or hidden from the admin panel, and are displayed on a dedicated public page. The table uses row-level security so public visitors can read published entries while only the portfolio owner can manage them.',date '2026-12-17',3,true)
on conflict (slug) do update set title=excluded.title,category=excluded.category,summary=excluded.summary,details=excluded.details,happened_at=excluded.happened_at,sort_order=excluded.sort_order,is_published=excluded.is_published,updated_at=now();
