alter table public.companies
  add column if not exists contact_email text,
  add column if not exists contact_phone text,
  add column if not exists website text,
  add column if not exists registered_address text;

alter table public.companies
  add constraint companies_contact_email_length check (contact_email is null or char_length(contact_email) <= 254),
  add constraint companies_contact_phone_length check (contact_phone is null or char_length(contact_phone) <= 40),
  add constraint companies_website_length check (website is null or char_length(website) <= 255),
  add constraint companies_registered_address_length check (registered_address is null or char_length(registered_address) <= 500);

revoke insert, update, delete on public.venues from authenticated;
grant select on public.venues to authenticated;
revoke update on public.companies from authenticated;
grant select on public.companies to authenticated;

create or replace function private.update_company_profile(
  p_company_id uuid, p_name text, p_contact_email text, p_contact_phone text,
  p_website text, p_registered_address text
) returns void language plpgsql security definer set search_path = '' as $$
declare v_role text;
begin
  if auth.uid() is null then raise exception 'Sign in to update company details.'; end if;
  select role into v_role from public.company_memberships
  where company_id=p_company_id and user_id=auth.uid() and status='active';
  if coalesce(v_role,'') not in ('owner','admin') then raise exception 'Only an owner or administrator can update company details.'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 2 and 120 then raise exception 'Company name must be between 2 and 120 characters.'; end if;
  if nullif(btrim(p_contact_email),'') is not null and btrim(p_contact_email) !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then raise exception 'Enter a valid contact email address.'; end if;
  update public.companies set
    name=btrim(p_name),
    contact_email=nullif(btrim(p_contact_email),''),
    contact_phone=nullif(btrim(p_contact_phone),''),
    website=nullif(btrim(p_website),''),
    registered_address=nullif(btrim(p_registered_address),''),
    updated_at=now()
  where id=p_company_id;
  if not found then raise exception 'Company not found.'; end if;
end; $$;

create or replace function private.save_company_venue(
  p_company_id uuid, p_venue_id uuid, p_name text, p_address text,
  p_timezone text, p_status text default 'active'
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_role text; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to manage venues.'; end if;
  select role into v_role from public.company_memberships
  where company_id=p_company_id and user_id=auth.uid() and status='active';
  if coalesce(v_role,'') not in ('owner','admin','manager') then raise exception 'You do not have permission to manage venues.'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 2 and 120 then raise exception 'Venue name must be between 2 and 120 characters.'; end if;
  if coalesce(p_timezone,'') not in ('Europe/London','Europe/Dublin','UTC') then
    if not exists (select 1 from pg_timezone_names where name=p_timezone) then raise exception 'Choose a valid time zone.'; end if;
  end if;
  if p_status not in ('active','inactive') then raise exception 'Invalid venue status.'; end if;
  if v_role='manager' and p_status <> 'active' and (p_venue_id is null or not exists (select 1 from public.venues where id=p_venue_id and company_id=p_company_id and status=p_status)) then
    raise exception 'Only an owner or administrator can deactivate a venue.';
  end if;
  if p_venue_id is null then
    insert into public.venues(company_id,name,address,timezone,status)
    values(p_company_id,btrim(p_name),nullif(btrim(p_address),''),p_timezone,p_status)
    returning id into v_id;
  else
    update public.venues set name=btrim(p_name),address=nullif(btrim(p_address),''),timezone=p_timezone,
      status=case when v_role in ('owner','admin') then p_status else status end,updated_at=now()
    where id=p_venue_id and company_id=p_company_id returning id into v_id;
    if v_id is null then raise exception 'Venue not found in this company.'; end if;
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'A venue with that name already exists in this company.';
end; $$;

revoke all on function private.update_company_profile(uuid,text,text,text,text,text) from public,anon,authenticated;
revoke all on function private.save_company_venue(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function private.update_company_profile(uuid,text,text,text,text,text) to authenticated;
grant execute on function private.save_company_venue(uuid,uuid,text,text,text,text) to authenticated;

create or replace function public.update_company_profile(
  p_company_id uuid, p_name text, p_contact_email text, p_contact_phone text,
  p_website text, p_registered_address text
) returns void language sql security invoker set search_path = ''
as $$ select private.update_company_profile(p_company_id,p_name,p_contact_email,p_contact_phone,p_website,p_registered_address); $$;

create or replace function public.save_company_venue(
  p_company_id uuid, p_venue_id uuid, p_name text, p_address text,
  p_timezone text, p_status text default 'active'
) returns uuid language sql security invoker set search_path = ''
as $$ select private.save_company_venue(p_company_id,p_venue_id,p_name,p_address,p_timezone,p_status); $$;

revoke all on function public.update_company_profile(uuid,text,text,text,text,text) from public,anon;
revoke all on function public.save_company_venue(uuid,uuid,text,text,text,text) from public,anon;
grant execute on function public.update_company_profile(uuid,text,text,text,text,text) to authenticated;
grant execute on function public.save_company_venue(uuid,uuid,text,text,text,text) to authenticated;
