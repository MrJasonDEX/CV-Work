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
