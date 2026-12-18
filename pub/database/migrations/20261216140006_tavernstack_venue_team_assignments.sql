create or replace function private.set_venue_member_assignment(
  p_company_id uuid, p_venue_id uuid, p_member_user_id uuid, p_assigned boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor_role text; v_target_role text; v_venue_status text;
begin
  if auth.uid() is null then raise exception 'Sign in to manage venue access.'; end if;
  select role into v_actor_role from public.company_memberships where company_id=p_company_id and user_id=auth.uid() and status='active';
  if coalesce(v_actor_role,'') not in ('owner','admin','manager') then raise exception 'You do not have permission to manage venue access.'; end if;
  select role into v_target_role from public.company_memberships where company_id=p_company_id and user_id=p_member_user_id and status='active' for update;
  if not found then raise exception 'That team member is not active in this company.'; end if;
  if v_target_role not in ('manager','staff') then raise exception 'Venue assignments are only used for managers and staff.'; end if;
  if v_actor_role='manager' and v_target_role<>'staff' then raise exception 'Managers can only manage venue access for staff.'; end if;
  select status into v_venue_status from public.venues where id=p_venue_id and company_id=p_company_id;
  if not found then raise exception 'That venue does not belong to this company.'; end if;
  if p_assigned then
    if v_venue_status<>'active' then raise exception 'Only active venues can be assigned.'; end if;
    if v_actor_role='manager' and not private.can_access_venue(p_company_id,p_venue_id) then raise exception 'You can only assign staff to venues you can access.'; end if;
    insert into public.venue_memberships(company_id,venue_id,user_id) values(p_company_id,p_venue_id,p_member_user_id)
    on conflict(company_id,venue_id,user_id) do nothing;
  else
    delete from public.venue_memberships where company_id=p_company_id and venue_id=p_venue_id and user_id=p_member_user_id;
  end if;
end;
$$;
revoke all on function private.set_venue_member_assignment(uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function private.set_venue_member_assignment(uuid,uuid,uuid,boolean) to authenticated;
create or replace function public.set_venue_member_assignment(
  p_company_id uuid,p_venue_id uuid,p_member_user_id uuid,p_assigned boolean
) returns void language sql security invoker set search_path = ''
as $$ select private.set_venue_member_assignment(p_company_id,p_venue_id,p_member_user_id,p_assigned); $$;
revoke all on function public.set_venue_member_assignment(uuid,uuid,uuid,boolean) from public,anon;
grant execute on function public.set_venue_member_assignment(uuid,uuid,uuid,boolean) to authenticated;
