CREATE OR REPLACE FUNCTION private.save_company_venue(p_company_id uuid, p_venue_id uuid, p_name text, p_address text, p_timezone text, p_status text DEFAULT 'active'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end; $function$;
