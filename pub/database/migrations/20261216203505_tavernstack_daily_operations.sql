-- TavernStack Phase 9: daily operations and shift records.
create table if not exists public.shift_checklists (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 name text not null check(char_length(trim(name)) between 2 and 120),
 checklist_type text not null default 'opening' check(checklist_type in('opening','closing','cleaning','food_safety','other')),
 items jsonb not null default '[]'::jsonb check(jsonb_typeof(items)='array'), is_active boolean not null default true,
 created_by uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.shift_checklist_runs (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 checklist_id uuid references public.shift_checklists(id) on delete set null, checklist_name text not null,
 checklist_type text not null default 'opening' check(checklist_type in('opening','closing','cleaning','food_safety','other')),
 items jsonb not null default '[]'::jsonb check(jsonb_typeof(items)='array'),
 status text not null default 'in_progress' check(status in('in_progress','completed','needs_attention')),
 completed_by uuid references auth.users(id), started_by uuid not null default auth.uid() references auth.users(id),
 started_at timestamptz not null default now(), completed_at timestamptz, notes text,
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create index if not exists shift_checklist_runs_venue_date_idx on public.shift_checklist_runs(company_id,venue_id,started_at desc);
create table if not exists public.handover_notes (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 title text not null check(char_length(trim(title)) between 2 and 160), body text not null check(char_length(trim(body)) between 1 and 10000),
 category text not null default 'general' check(category in('general','staff','stock','maintenance','customer','security','cash')),
 priority text not null default 'normal' check(priority in('low','normal','high','urgent')), status text not null default 'open' check(status in('open','acknowledged','resolved')),
 created_by uuid not null default auth.uid() references auth.users(id), acknowledged_by uuid references auth.users(id), resolved_by uuid references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create index if not exists handover_notes_venue_status_idx on public.handover_notes(company_id,venue_id,status,created_at desc);
create table if not exists public.maintenance_requests (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 title text not null check(char_length(trim(title)) between 2 and 160), description text, area text,
 priority text not null default 'normal' check(priority in('low','normal','high','urgent')),
 status text not null default 'reported' check(status in('reported','assigned','in_progress','awaiting_parts','completed','cancelled')),
 reported_by uuid not null default auth.uid() references auth.users(id), assigned_to uuid references auth.users(id), due_on date, completed_at timestamptz, resolution_notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create index if not exists maintenance_requests_venue_status_idx on public.maintenance_requests(company_id,venue_id,status,priority);
create table if not exists public.operational_tasks (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 title text not null check(char_length(trim(title)) between 2 and 160), description text,
 category text not null default 'general' check(category in('general','cleaning','stock','maintenance','compliance','customer')),
 priority text not null default 'normal' check(priority in('low','normal','high','urgent')), status text not null default 'open' check(status in('open','in_progress','completed','cancelled')),
 assigned_to uuid references auth.users(id), due_at timestamptz, created_by uuid not null default auth.uid() references auth.users(id),
 completed_by uuid references auth.users(id), completed_at timestamptz, is_recurring boolean not null default false,
 recurrence text check(recurrence in('daily','weekly','monthly')), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check((is_recurring=false) or recurrence is not null), foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create index if not exists operational_tasks_venue_due_idx on public.operational_tasks(company_id,venue_id,status,due_at);
create table if not exists public.incident_records (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 incident_type text not null check(incident_type in('accident','near_miss','customer','security','property','other')),
 occurred_at timestamptz not null default now(), location text, description text not null check(char_length(trim(description)) between 5 and 10000),
 action_taken text, people_involved text, severity text not null default 'low' check(severity in('low','moderate','serious','critical')),
 status text not null default 'open' check(status in('open','under_review','closed')),
 reported_by uuid not null default auth.uid() references auth.users(id), reviewed_by uuid references auth.users(id), reviewed_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create index if not exists incident_records_venue_date_idx on public.incident_records(company_id,venue_id,occurred_at desc);
create table if not exists public.cashup_records (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null, business_date date not null,
 till_total numeric(12,2) not null default 0 check(till_total>=0), cash_counted numeric(12,2) not null default 0 check(cash_counted>=0),
 card_total numeric(12,2) not null default 0 check(card_total>=0), paid_outs numeric(12,2) not null default 0 check(paid_outs>=0),
 expected_cash numeric(12,2) not null default 0 check(expected_cash>=0), variance numeric(12,2) generated always as (cash_counted-expected_cash) stored,
 notes text, status text not null default 'draft' check(status in('draft','submitted','approved')),
 completed_by uuid not null default auth.uid() references auth.users(id), approved_by uuid references auth.users(id), approved_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(company_id,venue_id,business_date,completed_by), foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create index if not exists cashup_records_venue_date_idx on public.cashup_records(company_id,venue_id,business_date desc);
do $$
declare t text; owner_col text;
begin
 foreach t in array array['shift_checklists','shift_checklist_runs','handover_notes','maintenance_requests','operational_tasks','incident_records','cashup_records'] loop
  owner_col := case t when 'shift_checklist_runs' then 'started_by' when 'maintenance_requests' then 'reported_by' when 'incident_records' then 'reported_by' when 'cashup_records' then 'completed_by' else 'created_by' end;
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('drop policy if exists %I on public.%I',t||'_venue_select',t);
  execute format('create policy %I on public.%I for select to authenticated using (private.can_access_venue(company_id,venue_id))',t||'_venue_select',t);
  execute format('drop policy if exists %I on public.%I',t||'_venue_insert',t);
  execute format('create policy %I on public.%I for insert to authenticated with check (private.can_access_venue(company_id,venue_id) and %I=(select auth.uid()))',t||'_venue_insert',t,owner_col);
  execute format('drop policy if exists %I on public.%I',t||'_venue_update',t);
  execute format('create policy %I on public.%I for update to authenticated using (private.can_access_venue(company_id,venue_id) and (private.has_company_role(company_id,array[''owner'',''admin'',''manager'']) or %I=(select auth.uid()))) with check (private.can_access_venue(company_id,venue_id))',t||'_venue_update',t,owner_col);
  execute format('drop policy if exists %I on public.%I',t||'_venue_delete',t);
  execute format('create policy %I on public.%I for delete to authenticated using (private.has_company_role(company_id,array[''owner'',''admin'',''manager'']) and private.can_access_venue(company_id,venue_id))',t||'_venue_delete',t);
 end loop;
end $$;
