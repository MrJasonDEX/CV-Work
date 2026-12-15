-- TavernStack operations hub: events, waste, cellar checks, incidents and document register
create table if not exists public.pub_events (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 title text not null check(length(trim(title)) between 2 and 160), event_type text not null default 'general',
 description text, starts_at timestamptz not null, ends_at timestamptz,
 status text not null default 'planned' check(status in ('planned','promoted','completed','cancelled')),
 capacity integer check(capacity is null or capacity>=0), booking_url text,
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), check(ends_at is null or ends_at>starts_at)
);
create index if not exists pub_events_venue_date_idx on public.pub_events(workspace_id,venue_id,starts_at);
alter table public.pub_events enable row level security;
grant select,insert,update,delete on public.pub_events to authenticated;
drop policy if exists pub_events_read on public.pub_events;
create policy pub_events_read on public.pub_events for select to authenticated using(private.is_member(workspace_id));
drop policy if exists pub_events_manage on public.pub_events;
create policy pub_events_manage on public.pub_events for all to authenticated using(private.has_role(workspace_id,array['owner','admin','manager'])) with check(private.has_role(workspace_id,array['owner','admin','manager']));

create table if not exists public.waste_records (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade, product_id uuid references public.products(id) on delete set null,
 waste_type text not null check(waste_type in ('spill','breakage','expired','staff_drink','complimentary','overpour','kitchen_waste','other')),
 quantity numeric(12,3) not null check(quantity>0), unit text not null default 'unit',
 unit_cost numeric(12,4) not null default 0 check(unit_cost>=0),
 total_cost numeric(12,2) generated always as (round(quantity*unit_cost,2)) stored,
 reason text, recorded_by uuid not null references auth.users(id), occurred_at timestamptz not null default now(),
 created_at timestamptz not null default now()
);
create index if not exists waste_records_venue_date_idx on public.waste_records(workspace_id,venue_id,occurred_at desc);
alter table public.waste_records enable row level security;
grant select,insert on public.waste_records to authenticated;
drop policy if exists waste_records_read on public.waste_records;
create policy waste_records_read on public.waste_records for select to authenticated using(private.is_member(workspace_id) and (recorded_by=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager'])));
drop policy if exists waste_records_insert on public.waste_records;
create policy waste_records_insert on public.waste_records for insert to authenticated with check(private.is_member(workspace_id) and recorded_by=(select auth.uid()));

create table if not exists public.cellar_line_checks (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade, line_name text not null,
 check_type text not null default 'cleaning' check(check_type in ('cleaning','temperature','gas_safety','coupler','other')),
 completed_at timestamptz not null default now(), next_due_at timestamptz,
 result text not null default 'complete' check(result in ('complete','issue_found','not_completed')),
 notes text, recorded_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
create index if not exists cellar_line_checks_due_idx on public.cellar_line_checks(workspace_id,venue_id,next_due_at);
alter table public.cellar_line_checks enable row level security;
grant select,insert,update on public.cellar_line_checks to authenticated;
drop policy if exists cellar_line_checks_read on public.cellar_line_checks;
create policy cellar_line_checks_read on public.cellar_line_checks for select to authenticated using(private.is_member(workspace_id));
drop policy if exists cellar_line_checks_insert on public.cellar_line_checks;
create policy cellar_line_checks_insert on public.cellar_line_checks for insert to authenticated with check(private.is_member(workspace_id) and recorded_by=(select auth.uid()));
drop policy if exists cellar_line_checks_manage on public.cellar_line_checks;
create policy cellar_line_checks_manage on public.cellar_line_checks for update to authenticated using(private.has_role(workspace_id,array['owner','admin','manager'])) with check(private.has_role(workspace_id,array['owner','admin','manager']));

create table if not exists public.incident_reports (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade, incident_type text not null,
 severity text not null default 'normal' check(severity in ('low','normal','high','critical')),
 occurred_at timestamptz not null default now(), description text not null, immediate_action text,
 status text not null default 'open' check(status in ('open','under_review','closed')),
 reported_by uuid not null references auth.users(id), reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists incident_reports_venue_date_idx on public.incident_reports(workspace_id,venue_id,occurred_at desc);
alter table public.incident_reports enable row level security;
grant select,insert,update on public.incident_reports to authenticated;
drop policy if exists incident_reports_read on public.incident_reports;
create policy incident_reports_read on public.incident_reports for select to authenticated using(private.is_member(workspace_id) and (reported_by=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager'])));
drop policy if exists incident_reports_insert on public.incident_reports;
create policy incident_reports_insert on public.incident_reports for insert to authenticated with check(private.is_member(workspace_id) and reported_by=(select auth.uid()));
drop policy if exists incident_reports_manage on public.incident_reports;
create policy incident_reports_manage on public.incident_reports for update to authenticated using(private.has_role(workspace_id,array['owner','admin','manager'])) with check(private.has_role(workspace_id,array['owner','admin','manager']));

create table if not exists public.venue_documents (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete cascade, title text not null, category text not null default 'general',
 storage_path text, expires_on date, visibility text not null default 'management' check(visibility in ('management','staff')),
 notes text, uploaded_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
create index if not exists venue_documents_scope_idx on public.venue_documents(workspace_id,venue_id,expires_on);
alter table public.venue_documents enable row level security;
grant select,insert,update,delete on public.venue_documents to authenticated;
drop policy if exists venue_documents_read on public.venue_documents;
create policy venue_documents_read on public.venue_documents for select to authenticated using(private.is_member(workspace_id) and (visibility='staff' or private.has_role(workspace_id,array['owner','admin','manager'])));
drop policy if exists venue_documents_manage on public.venue_documents;
create policy venue_documents_manage on public.venue_documents for all to authenticated using(private.has_role(workspace_id,array['owner','admin','manager'])) with check(private.has_role(workspace_id,array['owner','admin','manager']));
