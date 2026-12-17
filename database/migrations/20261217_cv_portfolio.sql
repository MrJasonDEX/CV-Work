-- Personal CV portfolio database schema
-- Project: jtuujmfivkmwezwsckxm (EU West)
-- Separate Supabase project. This schema is not connected to TavernStack.
-- Public access: read published CV data and submit enquiries.
-- Owner access: authenticated email jasongillam6@gmail.com only.

create extension if not exists pgcrypto;

create table if not exists public.cv_profile (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  headline text not null,
  location text not null default 'Glasgow, Scotland',
  summary text not null,
  email text not null,
  linkedin_url text,
  github_url text,
  is_published boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.cv_experience (
  id uuid primary key default gen_random_uuid(),
  role text not null,
  organisation text not null,
  location text,
  period text not null,
  description text not null,
  sort_order integer not null default 100,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.cv_skills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  level_label text not null default 'Experience',
  sort_order integer not null default 100,
  is_published boolean not null default true
);
create table if not exists public.cv_education (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  qualification text not null,
  institution text,
  year_label text,
  detail text,
  sort_order integer not null default 100,
  is_published boolean not null default true
);
create table if not exists public.cv_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  organisation text,
  opportunity_type text,
  message text not null,
  status text not null default 'new' check (status in ('new','reviewing','replied','closed')),
  created_at timestamptz not null default now()
);

alter table public.cv_profile enable row level security;
alter table public.cv_experience enable row level security;
alter table public.cv_skills enable row level security;
alter table public.cv_education enable row level security;
alter table public.cv_enquiries enable row level security;

-- Public CV reads only published content. Owner can also preview unpublished entries.
create policy "Public reads published profile" on public.cv_profile
for select to anon, authenticated
using (is_published or ((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Public reads published experience" on public.cv_experience
for select to anon, authenticated
using (is_published or ((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Public reads published skills" on public.cv_skills
for select to anon, authenticated
using (is_published or ((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Public reads published education" on public.cv_education
for select to anon, authenticated
using (is_published or ((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');

-- Owner-only content management.
create policy "Jason inserts profile" on public.cv_profile for insert to authenticated
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Jason updates profile" on public.cv_profile for update to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com')
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Jason deletes profile" on public.cv_profile for delete to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');

create policy "Jason inserts experience" on public.cv_experience for insert to authenticated
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Jason updates experience" on public.cv_experience for update to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com')
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Jason deletes experience" on public.cv_experience for delete to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');

create policy "Jason inserts skills" on public.cv_skills for insert to authenticated
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Jason updates skills" on public.cv_skills for update to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com')
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Jason deletes skills" on public.cv_skills for delete to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');

create policy "Jason inserts education" on public.cv_education for insert to authenticated
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Jason updates education" on public.cv_education for update to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com')
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Jason deletes education" on public.cv_education for delete to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');

-- Public visitors may only create new enquiries; private reads and status updates are owner-only.
create policy "Visitors can submit enquiries" on public.cv_enquiries for insert to anon, authenticated
with check (
  status = 'new'
  and length(trim(name)) between 2 and 120
  and length(trim(email)) between 5 and 254
  and length(trim(message)) between 10 and 5000
);
create policy "Jason reads enquiries" on public.cv_enquiries for select to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');
create policy "Jason manages enquiries" on public.cv_enquiries for update to authenticated
using (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com')
with check (((select auth.jwt()) ->> 'email') = 'jasongillam6@gmail.com');

grant select on public.cv_profile, public.cv_experience, public.cv_skills, public.cv_education to anon, authenticated;
grant insert on public.cv_enquiries to anon, authenticated;
grant select, insert, update, delete on public.cv_profile, public.cv_experience, public.cv_skills, public.cv_education to authenticated;
grant select, update on public.cv_enquiries to authenticated;

-- Never expose the platform helper as a public RPC.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
