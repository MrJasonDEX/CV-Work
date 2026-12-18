-- BusinessOS shared CRM, service jobs and task workflows.
-- Every record is company-scoped and optionally location-scoped.
create table if not exists public.business_contacts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  venue_id uuid,
  display_name text not null check (char_length(trim(display_name)) between 1 and 180),
  contact_type text not null default 'customer' check (contact_type in ('customer','supplier','partner','other')),
  organisation_name text,
  email text,
  phone text,
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,id),
  foreign key(company_id,venue_id) references public.venues(company_id,id) on delete set null
);
create index if not exists business_contacts_company_name_idx on public.business_contacts(company_id,display_name);
create index if not exists business_contacts_company_type_idx on public.business_contacts(company_id,contact_type);

create table if not exists public.business_jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  venue_id uuid,
  contact_id uuid,
  reference text not null,
  title text not null check (char_length(trim(title)) between 2 and 180),
  description text,
  category text not null default 'general',
  status text not null default 'open' check (status in ('open','in_progress','waiting','ready','completed','cancelled')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  assigned_to uuid references auth.users(id) on delete set null,
  due_at timestamptz,
  estimated_amount numeric(12,2) check (estimated_amount is null or estimated_amount >= 0),
  final_amount numeric(12,2) check (final_amount is null or final_amount >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid not null default auth.uid() references auth.users(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,id),
  unique(company_id,reference),
  foreign key(company_id,venue_id) references public.venues(company_id,id) on delete set null,
  foreign key(company_id,contact_id) references public.business_contacts(company_id,id) on delete set null
);
create index if not exists business_jobs_company_status_idx on public.business_jobs(company_id,status,updated_at desc);
create index if not exists business_jobs_assignee_idx on public.business_jobs(company_id,assigned_to,status);
create index if not exists business_jobs_contact_idx on public.business_jobs(company_id,contact_id);

create table if not exists public.business_job_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  job_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  foreign key(company_id,job_id) references public.business_jobs(company_id,id) on delete cascade
);
create index if not exists business_job_events_job_idx on public.business_job_events(company_id,job_id,created_at desc);

create table if not exists public.business_tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  venue_id uuid,
  title text not null check (char_length(trim(title)) between 2 and 180),
  description text,
  status text not null default 'todo' check (status in ('todo','in_progress','done','cancelled')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  assigned_to uuid references auth.users(id) on delete set null,
  due_at timestamptz,
  created_by uuid not null default auth.uid() references auth.users(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key(company_id,venue_id) references public.venues(company_id,id) on delete set null
);
create index if not exists business_tasks_company_status_idx on public.business_tasks(company_id,status,due_at);
create index if not exists business_tasks_assignee_idx on public.business_tasks(company_id,assigned_to,status);

alter table public.business_contacts enable row level security;
alter table public.business_jobs enable row level security;
alter table public.business_job_events enable row level security;
alter table public.business_tasks enable row level security;

grant select,insert,update,delete on public.business_contacts to authenticated;
grant select,insert,update,delete on public.business_jobs to authenticated;
grant select,insert on public.business_job_events to authenticated;
grant select,insert,update,delete on public.business_tasks to authenticated;

drop policy if exists "Company members access business contacts" on public.business_contacts;
create policy "Company members access business contacts" on public.business_contacts
for select to authenticated using (
  private.is_company_member(company_id)
  and (venue_id is null or private.can_access_venue(company_id,venue_id))
);
drop policy if exists "Company members create business contacts" on public.business_contacts;
create policy "Company members create business contacts" on public.business_contacts
for insert to authenticated with check (
  private.is_company_member(company_id)
  and created_by=(select auth.uid())
  and (venue_id is null or private.can_access_venue(company_id,venue_id))
);
drop policy if exists "Contact owners and managers update business contacts" on public.business_contacts;
create policy "Contact owners and managers update business contacts" on public.business_contacts
for update to authenticated using (
  private.is_company_member(company_id)
  and (created_by=(select auth.uid()) or private.has_company_role(company_id,array['owner','admin','manager']))
) with check (
  private.is_company_member(company_id)
  and (venue_id is null or private.can_access_venue(company_id,venue_id))
);
drop policy if exists "Company managers delete business contacts" on public.business_contacts;
create policy "Company managers delete business contacts" on public.business_contacts
for delete to authenticated using (private.has_company_role(company_id,array['owner','admin']));

drop policy if exists "Company members access business jobs" on public.business_jobs;
create policy "Company members access business jobs" on public.business_jobs
for select to authenticated using (
  private.is_company_member(company_id)
  and (venue_id is null or private.can_access_venue(company_id,venue_id))
);
drop policy if exists "Company members create business jobs" on public.business_jobs;
create policy "Company members create business jobs" on public.business_jobs
for insert to authenticated with check (
  private.is_company_member(company_id)
  and created_by=(select auth.uid())
  and (venue_id is null or private.can_access_venue(company_id,venue_id))
);
drop policy if exists "Job creators and managers update business jobs" on public.business_jobs;
create policy "Job creators and managers update business jobs" on public.business_jobs
for update to authenticated using (
  private.is_company_member(company_id)
  and (created_by=(select auth.uid()) or assigned_to=(select auth.uid()) or private.has_company_role(company_id,array['owner','admin','manager']))
) with check (
  private.is_company_member(company_id)
  and (venue_id is null or private.can_access_venue(company_id,venue_id))
);
drop policy if exists "Company managers delete business jobs" on public.business_jobs;
create policy "Company managers delete business jobs" on public.business_jobs
for delete to authenticated using (private.has_company_role(company_id,array['owner','admin']));

drop policy if exists "Company members access business job events" on public.business_job_events;
create policy "Company members access business job events" on public.business_job_events
for select to authenticated using (
  private.is_company_member(company_id)
  and exists (
    select 1 from public.business_jobs j
    where j.company_id=business_job_events.company_id and j.id=business_job_events.job_id
      and (j.venue_id is null or private.can_access_venue(j.company_id,j.venue_id))
  )
);
drop policy if exists "Company members create business job events" on public.business_job_events;
create policy "Company members create business job events" on public.business_job_events
for insert to authenticated with check (
  private.is_company_member(company_id)
  and actor_id=(select auth.uid())
  and exists (
    select 1 from public.business_jobs j
    where j.company_id=business_job_events.company_id and j.id=business_job_events.job_id
      and (j.venue_id is null or private.can_access_venue(j.company_id,j.venue_id))
  )
);

drop policy if exists "Company members access business tasks" on public.business_tasks;
create policy "Company members access business tasks" on public.business_tasks
for select to authenticated using (
  private.is_company_member(company_id)
  and (venue_id is null or private.can_access_venue(company_id,venue_id))
);
drop policy if exists "Company members create business tasks" on public.business_tasks;
create policy "Company members create business tasks" on public.business_tasks
for insert to authenticated with check (
  private.is_company_member(company_id)
  and created_by=(select auth.uid())
  and (venue_id is null or private.can_access_venue(company_id,venue_id))
);
drop policy if exists "Task owners and managers update business tasks" on public.business_tasks;
create policy "Task owners and managers update business tasks" on public.business_tasks
for update to authenticated using (
  private.is_company_member(company_id)
  and (created_by=(select auth.uid()) or assigned_to=(select auth.uid()) or private.has_company_role(company_id,array['owner','admin','manager']))
) with check (
  private.is_company_member(company_id)
  and (venue_id is null or private.can_access_venue(company_id,venue_id))
);
drop policy if exists "Company managers delete business tasks" on public.business_tasks;
create policy "Company managers delete business tasks" on public.business_tasks
for delete to authenticated using (private.has_company_role(company_id,array['owner','admin']));
