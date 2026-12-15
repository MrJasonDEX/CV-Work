-- TavernStack expansion foundation: workforce, finance, assets and commercial onboarding.
-- Apply after the staff self-service migration.
create table if not exists public.employee_profiles (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null, venue_id uuid references public.venues(id) on delete set null, full_name text not null,
 phone text, job_title text, employment_type text not null default 'hourly', hourly_rate numeric(10,2) not null default 0 check(hourly_rate>=0),
 holiday_allowance_days numeric(6,2) not null default 28 check(holiday_allowance_days>=0), holiday_year_start date,
 start_date date, end_date date, active boolean not null default true, emergency_contact_name text, emergency_contact_phone text,
 notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id,user_id)
);
create table if not exists public.staff_availability (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete cascade, user_id uuid not null, available_from timestamptz not null,
 available_to timestamptz not null, availability_type text not null default 'unavailable' check(availability_type in ('available','unavailable','preferred')),
 note text, status text not null default 'pending' check(status in ('pending','approved','declined')), reviewed_by uuid, reviewed_at timestamptz,
 created_at timestamptz not null default now(), check(available_to>available_from)
);
create table if not exists public.shift_swap_requests (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete cascade, shift_id uuid not null references public.rota_shifts(id) on delete cascade,
 requester_id uuid not null, offered_to uuid, reason text, status text not null default 'pending' check(status in ('pending','accepted','approved','declined','cancelled')),
 manager_note text, reviewed_by uuid, reviewed_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.payroll_adjustments (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete set null, user_id uuid not null, adjustment_date date not null default current_date,
 adjustment_type text not null default 'bonus', amount numeric(10,2) not null default 0, note text, created_by uuid not null, created_at timestamptz not null default now()
);
create table if not exists public.expense_records (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete set null, supplier_name text, invoice_number text, expense_date date not null default current_date,
 due_date date, category text not null default 'Other', net_amount numeric(12,2) not null default 0, vat_amount numeric(12,2) not null default 0,
 gross_amount numeric(12,2) not null default 0, status text not null default 'unpaid' check(status in ('unpaid','paid','overdue','void')),
 invoice_file_path text, notes text, recorded_by uuid not null, created_at timestamptz not null default now()
);
create table if not exists public.equipment_assets (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete cascade, asset_name text not null, category text, make_model text, serial_number text,
 location text, installed_on date, warranty_until date, service_due date, status text not null default 'operational',
 qr_token uuid not null default gen_random_uuid() unique, notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.maintenance_jobs (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete cascade, asset_id uuid references public.equipment_assets(id) on delete set null,
 title text not null, description text, priority text not null default 'normal' check(priority in ('low','normal','high','urgent')),
 status text not null default 'open' check(status in ('open','in_progress','awaiting_contractor','completed','cancelled')),
 reported_by uuid not null, assigned_to text, contractor text, cost numeric(12,2) not null default 0,
 reported_at timestamptz not null default now(), completed_at timestamptz
);
create table if not exists public.subscription_accounts (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
 plan_code text not null default 'trial', status text not null default 'trial' check(status in ('trial','active','past_due','cancelled','incomplete')),
 trial_ends_at timestamptz, billing_email text, billing_customer_id text, billing_subscription_id text, venue_limit integer not null default 1,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists employee_profiles_workspace_idx on public.employee_profiles(workspace_id,active);
create index if not exists staff_availability_lookup_idx on public.staff_availability(workspace_id,venue_id,available_from);
create index if not exists shift_swap_workspace_idx on public.shift_swap_requests(workspace_id,status,created_at desc);
create index if not exists payroll_adjustments_period_idx on public.payroll_adjustments(workspace_id,adjustment_date,user_id);
create index if not exists expense_records_date_idx on public.expense_records(workspace_id,venue_id,expense_date desc);
create index if not exists equipment_assets_venue_idx on public.equipment_assets(workspace_id,venue_id,status);
create index if not exists maintenance_jobs_status_idx on public.maintenance_jobs(workspace_id,venue_id,status,reported_at desc);
create index if not exists employee_profiles_venue_fk_idx on public.employee_profiles(venue_id);
create index if not exists equipment_assets_venue_fk_idx on public.equipment_assets(venue_id);
create index if not exists expense_records_venue_fk_idx on public.expense_records(venue_id);
create index if not exists maintenance_jobs_asset_fk_idx on public.maintenance_jobs(asset_id);
create index if not exists maintenance_jobs_venue_fk_idx on public.maintenance_jobs(venue_id);
create index if not exists payroll_adjustments_venue_fk_idx on public.payroll_adjustments(venue_id);
create index if not exists shift_swap_requests_shift_fk_idx on public.shift_swap_requests(shift_id);
create index if not exists shift_swap_requests_venue_fk_idx on public.shift_swap_requests(venue_id);
create index if not exists staff_availability_venue_fk_idx on public.staff_availability(venue_id);
alter table public.employee_profiles enable row level security;
alter table public.staff_availability enable row level security;
alter table public.shift_swap_requests enable row level security;
alter table public.payroll_adjustments enable row level security;
alter table public.expense_records enable row level security;
alter table public.equipment_assets enable row level security;
alter table public.maintenance_jobs enable row level security;
alter table public.subscription_accounts enable row level security;
drop policy if exists employee_profiles_read on public.employee_profiles;
create policy employee_profiles_read on public.employee_profiles for select to authenticated using (private.is_member(workspace_id) and (user_id=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager'])));
drop policy if exists employee_profiles_manage on public.employee_profiles;
create policy employee_profiles_insert on public.employee_profiles for insert to authenticated with check (private.has_role(workspace_id,array['owner','admin','manager']));
create policy employee_profiles_update on public.employee_profiles for update to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
create policy employee_profiles_delete on public.employee_profiles for delete to authenticated using (private.has_role(workspace_id,array['owner','admin','manager']));
drop policy if exists employee_profiles_self_insert on public.employee_profiles;
drop policy if exists staff_availability_read on public.staff_availability;
create policy staff_availability_read on public.staff_availability for select to authenticated using (private.is_member(workspace_id) and (user_id=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager'])));
drop policy if exists staff_availability_insert on public.staff_availability;
create policy staff_availability_insert on public.staff_availability for insert to authenticated with check (private.is_member(workspace_id) and user_id=(select auth.uid()));
drop policy if exists staff_availability_manage on public.staff_availability;
create policy staff_availability_manage on public.staff_availability for update to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
drop policy if exists shift_swap_read on public.shift_swap_requests;
create policy shift_swap_read on public.shift_swap_requests for select to authenticated using (private.is_member(workspace_id) and (requester_id=(select auth.uid()) or offered_to=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager'])));
drop policy if exists shift_swap_insert on public.shift_swap_requests;
create policy shift_swap_insert on public.shift_swap_requests for insert to authenticated with check (private.is_member(workspace_id) and requester_id=(select auth.uid()));
drop policy if exists shift_swap_update on public.shift_swap_requests;
create policy shift_swap_update on public.shift_swap_requests for update to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
drop policy if exists payroll_adjustments_read on public.payroll_adjustments;
create policy payroll_adjustments_read on public.payroll_adjustments for select to authenticated using (private.has_role(workspace_id,array['owner','admin','manager']));
drop policy if exists payroll_adjustments_manage on public.payroll_adjustments;
create policy payroll_adjustments_insert on public.payroll_adjustments for insert to authenticated with check (private.has_role(workspace_id,array['owner','admin','manager']));
create policy payroll_adjustments_update on public.payroll_adjustments for update to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
create policy payroll_adjustments_delete on public.payroll_adjustments for delete to authenticated using (private.has_role(workspace_id,array['owner','admin','manager']));
drop policy if exists expense_records_read on public.expense_records;
create policy expense_records_read on public.expense_records for select to authenticated using (private.has_role(workspace_id,array['owner','admin','manager']));
drop policy if exists expense_records_manage on public.expense_records;
create policy expense_records_insert on public.expense_records for insert to authenticated with check (private.has_role(workspace_id,array['owner','admin','manager']));
create policy expense_records_update on public.expense_records for update to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
create policy expense_records_delete on public.expense_records for delete to authenticated using (private.has_role(workspace_id,array['owner','admin','manager']));
drop policy if exists equipment_assets_read on public.equipment_assets;
create policy equipment_assets_read on public.equipment_assets for select to authenticated using (private.is_member(workspace_id));
drop policy if exists equipment_assets_manage on public.equipment_assets;
create policy equipment_assets_insert on public.equipment_assets for insert to authenticated with check (private.has_role(workspace_id,array['owner','admin','manager']));
create policy equipment_assets_update on public.equipment_assets for update to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
create policy equipment_assets_delete on public.equipment_assets for delete to authenticated using (private.has_role(workspace_id,array['owner','admin','manager']));
drop policy if exists maintenance_jobs_read on public.maintenance_jobs;
create policy maintenance_jobs_read on public.maintenance_jobs for select to authenticated using (private.is_member(workspace_id));
drop policy if exists maintenance_jobs_insert on public.maintenance_jobs;
create policy maintenance_jobs_insert on public.maintenance_jobs for insert to authenticated with check (private.is_member(workspace_id) and reported_by=(select auth.uid()));
drop policy if exists maintenance_jobs_manage on public.maintenance_jobs;
create policy maintenance_jobs_manage on public.maintenance_jobs for update to authenticated using (private.has_role(workspace_id,array['owner','admin','manager'])) with check (private.has_role(workspace_id,array['owner','admin','manager']));
drop policy if exists subscription_accounts_read on public.subscription_accounts;
create policy subscription_accounts_read on public.subscription_accounts for select to authenticated using (private.has_role(workspace_id,array['owner','admin']));
drop policy if exists subscription_accounts_manage on public.subscription_accounts;
create policy subscription_accounts_insert on public.subscription_accounts for insert to authenticated with check (private.has_role(workspace_id,array['owner','admin']));
create policy subscription_accounts_update on public.subscription_accounts for update to authenticated using (private.has_role(workspace_id,array['owner','admin'])) with check (private.has_role(workspace_id,array['owner','admin']));
create policy subscription_accounts_delete on public.subscription_accounts for delete to authenticated using (private.has_role(workspace_id,array['owner','admin']));
grant select,insert,update,delete on public.employee_profiles,public.staff_availability,public.shift_swap_requests,public.payroll_adjustments,public.expense_records,public.equipment_assets,public.maintenance_jobs,public.subscription_accounts to authenticated;
