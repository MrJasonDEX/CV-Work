-- Repair venue-code generation and make single-venue company invitations rota-ready.
create or replace function private.create_venue_access_code(
  p_company_id uuid,
  p_venue_id uuid,
  p_granted_role text default 'staff',
  p_max_uses integer default 1,
  p_expires_in_days integer default 7
)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor_role text;
  v_venue_status text;
  v_code text;
begin
  if auth.uid() is null then raise exception 'Sign in to create a venue code.'; end if;
  select role into v_actor_role
  from public.company_memberships
  where company_id=p_company_id and user_id=auth.uid() and status='active';
  if coalesce(v_actor_role,'') not in ('owner','admin','manager') then
    raise exception 'You do not have permission to create venue codes.';
  end if;
  if p_granted_role not in ('manager','staff') then
    raise exception 'Venue codes can only grant manager or staff access.';
  end if;
  if v_actor_role='manager' and p_granted_role<>'staff' then
    raise exception 'Managers can only create staff access codes.';
  end if;
  if p_max_uses is null or p_max_uses not between 1 and 500 then
    raise exception 'Usage limit must be between 1 and 500.';
  end if;
  if p_expires_in_days is null or p_expires_in_days not between 1 and 90 then
    raise exception 'Expiry must be between 1 and 90 days.';
  end if;
  select status into v_venue_status from public.venues
  where id=p_venue_id and company_id=p_company_id;
  if not found or v_venue_status<>'active' then
    raise exception 'Choose an active venue in your company.';
  end if;
  if v_actor_role='manager' and not private.can_access_venue(p_company_id,p_venue_id) then
    raise exception 'You can only create codes for venues you can access.';
  end if;
  v_code := upper(substr(encode(extensions.gen_random_bytes(12),'hex'),1,18));
  insert into public.venue_access_codes(company_id,venue_id,token_hash,granted_role,max_uses,expires_at,created_by)
  values(p_company_id,p_venue_id,encode(sha256(convert_to(v_code,'UTF8')),'hex'),p_granted_role,p_max_uses,now()+make_interval(days=>p_expires_in_days),auth.uid());
  return v_code;
end;
$function$;

create or replace function private.accept_company_invitation(p_token_hash text)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_invitation public.company_invitations%rowtype;
  v_active_venue_id uuid;
  v_active_venue_count integer;
begin
  if v_user_id is null then raise exception 'Sign in before accepting a workspace invitation.'; end if;
  if p_token_hash is null or length(p_token_hash) < 40 or length(p_token_hash) > 128 then
    raise exception 'This invitation link is invalid.';
  end if;
  select lower(u.email) into v_email from auth.users u where u.id=v_user_id;
  select * into v_invitation from public.company_invitations ci where ci.token_hash=p_token_hash for update;
  if not found then raise exception 'This invitation link is invalid or has expired.'; end if;
  if v_invitation.accepted_at is not null or v_invitation.expires_at <= now() then
    raise exception 'This invitation has already been used or has expired.';
  end if;
  if lower(v_invitation.email) <> coalesce(v_email,'') then
    raise exception 'Sign in with the email address this invitation was sent to.';
  end if;
  if exists (
    select 1 from public.company_memberships cm
    where cm.company_id=v_invitation.company_id and cm.user_id=v_user_id
  ) then
    raise exception 'You already have a membership record for this company. Ask a company administrator to review your access.';
  end if;
  insert into public.company_memberships(company_id,user_id,role,status)
  values(v_invitation.company_id,v_user_id,v_invitation.role,'active');

  -- A single-venue company has an unambiguous work location. Multi-venue
  -- companies still require an administrator to choose venue access.
  if v_invitation.role in ('manager','staff') then
    select count(*), min(id) into v_active_venue_count,v_active_venue_id
    from public.venues
    where company_id=v_invitation.company_id and status='active';
    if v_active_venue_count=1 then
      insert into public.venue_memberships(company_id,venue_id,user_id)
      values(v_invitation.company_id,v_active_venue_id,v_user_id)
      on conflict(venue_id,user_id) do nothing;
    end if;
  end if;
  update public.company_invitations set accepted_at=now() where id=v_invitation.id;
  return v_invitation.company_id;
end;
$function$;
