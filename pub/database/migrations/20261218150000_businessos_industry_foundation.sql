-- BusinessOS: industry-neutral company foundation.
-- Adds an industry profile to each company without changing existing tenant access rules.
alter table public.companies
  add column if not exists industry_key text not null default 'hospitality',
  add column if not exists business_profile jsonb not null default '{}'::jsonb;

alter table public.companies
  drop constraint if exists companies_industry_key_check;
alter table public.companies
  add constraint companies_industry_key_check
  check (industry_key in (
    'hospitality','mobile_repair','retail','professional_services',
    'health_beauty','automotive','construction','other'
  ));

comment on column public.companies.industry_key is
  'BusinessOS industry configuration key; controls enabled industry modules and terminology.';
comment on column public.companies.business_profile is
  'Non-sensitive business configuration and preferences. Never store secrets or customer device credentials here.';

-- Keep the existing three-argument onboarding RPC working for older clients.
-- New clients call this four-argument overload to save the selected industry.
create or replace function public.create_company_with_venue(
  p_company_name text,
  p_venue_name text,
  p_address text,
  p_industry_key text
)
returns table(company_id uuid, venue_id uuid)
language plpgsql
security definer
set search_path=''
as $$
declare
  v_company_id uuid;
  v_venue_id uuid;
  v_user_id uuid := auth.uid();
  v_industry text := lower(trim(coalesce(p_industry_key,'')));
begin
  if v_user_id is null then
    raise exception 'You must be signed in to create a workspace.';
  end if;
  if char_length(trim(coalesce(p_company_name,''))) < 2
     or char_length(trim(p_company_name)) > 120 then
    raise exception 'Enter a company name between 2 and 120 characters.';
  end if;
  if char_length(trim(coalesce(p_venue_name,''))) < 2
     or char_length(trim(p_venue_name)) > 120 then
    raise exception 'Enter a business location name between 2 and 120 characters.';
  end if;
  if v_industry not in (
    'hospitality','mobile_repair','retail','professional_services',
    'health_beauty','automotive','construction','other'
  ) then
    raise exception 'Choose a valid business type.';
  end if;

  insert into public.companies(name, created_by, industry_key)
  values(trim(p_company_name), v_user_id, v_industry)
  returning id into v_company_id;

  insert into public.company_memberships(company_id,user_id,role)
  values(v_company_id,v_user_id,'owner');

  insert into public.venues(company_id,name,address)
  values(v_company_id,trim(p_venue_name),nullif(trim(coalesce(p_address,'')),''))
  returning id into v_venue_id;

  insert into public.venue_memberships(company_id,venue_id,user_id)
  values(v_company_id,v_venue_id,v_user_id);

  return query select v_company_id,v_venue_id;
end;
$$;

revoke all on function public.create_company_with_venue(text,text,text,text) from public,anon;
grant execute on function public.create_company_with_venue(text,text,text,text) to authenticated;
