-- TavernStack Phase 10: compliance records, temperature logs and allergen declarations.
alter table public.stock_products add column if not exists allergens text[] not null default '{}', add column if not exists allergen_notes text;
alter table public.recipes add column if not exists allergens text[] not null default '{}', add column if not exists allergen_notes text;
create table if not exists public.compliance_documents (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 document_type text not null check(document_type in('premises_licence','personal_licence','food_hygiene','insurance','fire_safety','gas_safety','electrical_safety','training','first_aid','food_safety','risk_assessment','other')),
 title text not null check(char_length(trim(title)) between 2 and 180), holder_name text, reference_number text, issued_on date, expires_on date, document_url text, notes text,
 status text not null default 'active' check(status in('active','pending','expired','archived')),
 created_by uuid not null default auth.uid() references auth.users(id), updated_by uuid references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 check(document_url is null or document_url ~ '^https?://')
);
create index if not exists compliance_documents_expiry_idx on public.compliance_documents(company_id,venue_id,expires_on) where status<>'archived';
create table if not exists public.compliance_checks (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 check_type text not null check(check_type in('food_safety','cleaning','fire_safety','health_safety','challenge_25','equipment','audit','other')),
 title text not null check(char_length(trim(title)) between 2 and 180), result text not null default 'pass' check(result in('pass','issue_found','not_applicable')),
 details text, corrective_action text, checked_at timestamptz not null default now(), next_due_on date,
 completed_by uuid not null default auth.uid() references auth.users(id), reviewed_by uuid references auth.users(id), reviewed_at timestamptz,
 created_at timestamptz not null default now(), foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create index if not exists compliance_checks_due_idx on public.compliance_checks(company_id,venue_id,next_due_on desc);
create table if not exists public.temperature_logs (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 equipment_name text not null check(char_length(trim(equipment_name)) between 2 and 120),
 equipment_type text not null check(equipment_type in('fridge','freezer','cellar','hot_hold','delivery','other')),
 temperature_c numeric(5,2) not null check(temperature_c between -80 and 150), min_temperature_c numeric(5,2), max_temperature_c numeric(5,2),
 within_range boolean generated always as ((min_temperature_c is null or temperature_c>=min_temperature_c) and (max_temperature_c is null or temperature_c<=max_temperature_c)) stored,
 corrective_action text, recorded_at timestamptz not null default now(), recorded_by uuid not null default auth.uid() references auth.users(id),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 check(min_temperature_c is null or max_temperature_c is null or min_temperature_c<=max_temperature_c)
);
create index if not exists temperature_logs_venue_date_idx on public.temperature_logs(company_id,venue_id,recorded_at desc);
do $$
declare t text; owner_col text;
begin
 foreach t in array array['compliance_documents','compliance_checks','temperature_logs'] loop
  owner_col:=case t when 'compliance_checks' then 'completed_by' when 'temperature_logs' then 'recorded_by' else 'created_by' end;
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('drop policy if exists %I on public.%I',t||'_venue_select',t);
  execute format('create policy %I on public.%I for select to authenticated using(private.can_access_venue(company_id,venue_id))',t||'_venue_select',t);
  execute format('drop policy if exists %I on public.%I',t||'_venue_insert',t);
  execute format('create policy %I on public.%I for insert to authenticated with check(private.can_access_venue(company_id,venue_id) and %I=(select auth.uid()))',t||'_venue_insert',t,owner_col);
  execute format('drop policy if exists %I on public.%I',t||'_venue_update',t);
  execute format('create policy %I on public.%I for update to authenticated using(private.can_access_venue(company_id,venue_id) and (private.has_company_role(company_id,array[''owner'',''admin'',''manager'']) or %I=(select auth.uid()))) with check(private.can_access_venue(company_id,venue_id) and (private.has_company_role(company_id,array[''owner'',''admin'',''manager'']) or %I=(select auth.uid())))',t||'_venue_update',t,owner_col,owner_col);
  execute format('drop policy if exists %I on public.%I',t||'_venue_delete',t);
  execute format('create policy %I on public.%I for delete to authenticated using(private.has_company_role(company_id,array[''owner'',''admin'',''manager'']) and private.can_access_venue(company_id,venue_id))',t||'_venue_delete',t);
 end loop;
end $$;