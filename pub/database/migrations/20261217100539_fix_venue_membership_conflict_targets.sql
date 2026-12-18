-- Fix venue membership upserts to target the actual unique key.
-- venue_memberships has UNIQUE (venue_id, user_id), not
-- UNIQUE (company_id, venue_id, user_id).

create or replace function private.accept_venue_access_code(p_code text)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_code public.venue_access_codes%rowtype;
  v_existing_role text;
begin
  if v_user_id is null then raise exception 'Sign in before joining a venue.'; end if;
  if p_code is null or length(btrim(p_code)) not between 8 and 40 then
    raise exception 'Enter a valid venue code.';
  end if;
  select * into v_code
  from public.venue_access_codes
  where token_hash=encode(sha256(convert_to(upper(btrim(p_code)),'UTF8')),'hex')
  for update;
  if not found or v_code.revoked_at is not null or v_code.expires_at<=now() or v_code.uses_count>=v_code.max_uses then
    raise exception 'That venue code is invalid, expired or has reached its usage limit.';
  end if;
  if not exists(select 1 from public.venues where id=v_code.venue_id and company_id=v_code.company_id and status='active') then
    raise exception 'This venue is no longer accepting new members.';
  end if;
  select role into v_existing_role
  from public.company_memberships
  where company_id=v_code.company_id and user_id=v_user_id
  for update;
  if found then
    if exists(select 1 from public.company_memberships where company_id=v_code.company_id and user_id=v_user_id and status<>'active') then
      raise exception 'Your company access is suspended. Ask an administrator for help.';
    end if;
    if v_existing_role in ('owner','admin') then
      raise exception 'You already have company-wide access to this venue.';
    end if;
    if v_existing_role='staff' and v_code.granted_role='manager' then
      raise exception 'This code cannot upgrade your existing staff role.';
    end if;
  else
    insert into public.company_memberships(company_id,user_id,role,status)
    values(v_code.company_id,v_user_id,v_code.granted_role,'active');
  end if;
  insert into public.venue_memberships(company_id,venue_id,user_id)
  values(v_code.company_id,v_code.venue_id,v_user_id)
  on conflict(venue_id,user_id) do nothing;
  update public.venue_access_codes set uses_count=uses_count+1 where id=v_code.id;
  return v_code.company_id;
end;
$function$;

create or replace function private.set_venue_member_assignment(
  p_company_id uuid,
  p_venue_id uuid,
  p_member_user_id uuid,
  p_assigned boolean
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor_role text;
  v_target_role text;
  v_venue_status text;
begin
  if auth.uid() is null then raise exception 'Sign in to manage venue access.'; end if;
  select role into v_actor_role from public.company_memberships
  where company_id=p_company_id and user_id=auth.uid() and status='active';
  if coalesce(v_actor_role,'') not in ('owner','admin','manager') then
    raise exception 'You do not have permission to manage venue access.';
  end if;
  select role into v_target_role from public.company_memberships
  where company_id=p_company_id and user_id=p_member_user_id and status='active' for update;
  if not found then raise exception 'That team member is not active in this company.'; end if;
  if v_target_role not in ('manager','staff') then
    raise exception 'Venue assignments are only used for managers and staff.';
  end if;
  if v_actor_role='manager' and v_target_role<>'staff' then
    raise exception 'Managers can only manage venue access for staff.';
  end if;
  select status into v_venue_status from public.venues where id=p_venue_id and company_id=p_company_id;
  if not found then raise exception 'That venue does not belong to this company.'; end if;
  if p_assigned then
    if v_venue_status<>'active' then raise exception 'Only active venues can be assigned.'; end if;
    if v_actor_role='manager' and not private.can_access_venue(p_company_id,p_venue_id) then
      raise exception 'You can only assign staff to venues you can access.';
    end if;
    insert into public.venue_memberships(company_id,venue_id,user_id)
    values(p_company_id,p_venue_id,p_member_user_id)
    on conflict(venue_id,user_id) do nothing;
  else
    delete from public.venue_memberships
    where company_id=p_company_id and venue_id=p_venue_id and user_id=p_member_user_id;
  end if;
end;
$function$;
