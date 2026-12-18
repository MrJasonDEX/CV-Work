-- Harden staff assignment, clock-in and shift-swap workflows.
drop policy if exists "Managers manage staff profiles" on public.staff_profiles;
create policy "Managers manage staff profiles" on public.staff_profiles for all to authenticated
using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id))
with check(
 private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)
 and exists(select 1 from public.company_memberships cm where cm.company_id=staff_profiles.company_id and cm.user_id=staff_profiles.user_id and cm.status='active')
 and (exists(select 1 from public.company_memberships cm where cm.company_id=staff_profiles.company_id and cm.user_id=staff_profiles.user_id and cm.status='active' and cm.role in('owner','admin'))
  or exists(select 1 from public.venue_memberships vm where vm.company_id=staff_profiles.company_id and vm.venue_id=staff_profiles.venue_id and vm.user_id=staff_profiles.user_id))
);
drop policy if exists "Managers manage rota shifts" on public.rota_shifts;
create policy "Managers manage rota shifts" on public.rota_shifts for all to authenticated
using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id))
with check(
 private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)
 and exists(select 1 from public.company_memberships cm where cm.company_id=rota_shifts.company_id and cm.user_id=rota_shifts.user_id and cm.status='active')
 and (exists(select 1 from public.company_memberships cm where cm.company_id=rota_shifts.company_id and cm.user_id=rota_shifts.user_id and cm.status='active' and cm.role in('owner','admin'))
  or exists(select 1 from public.venue_memberships vm where vm.company_id=rota_shifts.company_id and vm.venue_id=rota_shifts.venue_id and vm.user_id=rota_shifts.user_id))
);
drop policy if exists "Staff request own shift swap" on public.shift_swap_requests;
create policy "Staff request own shift swap" on public.shift_swap_requests for insert to authenticated with check(
 requested_by=(select auth.uid()) and private.can_access_venue(company_id,venue_id)
 and exists(select 1 from public.rota_shifts s where s.id=shift_swap_requests.shift_id and s.company_id=shift_swap_requests.company_id and s.venue_id=shift_swap_requests.venue_id and s.user_id=(select auth.uid()))
 and (target_user_id is null or exists(select 1 from public.company_memberships cm where cm.company_id=shift_swap_requests.company_id and cm.user_id=shift_swap_requests.target_user_id and cm.status='active'
  and (cm.role in('owner','admin') or exists(select 1 from public.venue_memberships vm where vm.company_id=shift_swap_requests.company_id and vm.venue_id=shift_swap_requests.venue_id and vm.user_id=cm.user_id)))
);
create or replace function private.clock_in_self(p_company_id uuid,p_venue_id uuid,p_shift_id uuid default null)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in before clocking in.'; end if;
 if not private.can_access_venue(p_company_id,p_venue_id) then raise exception 'You do not have access to this venue.'; end if;
 if p_shift_id is not null and not exists(select 1 from public.rota_shifts s where s.id=p_shift_id and s.company_id=p_company_id and s.venue_id=p_venue_id and s.user_id=auth.uid() and s.status='published') then raise exception 'That shift is not assigned to you.'; end if;
 if exists(select 1 from public.time_entries t where t.company_id=p_company_id and t.user_id=auth.uid() and t.clocked_out_at is null) then raise exception 'You already have an open clock-in.'; end if;
 insert into public.time_entries(company_id,venue_id,user_id,shift_id,clocked_in_at) values(p_company_id,p_venue_id,auth.uid(),p_shift_id,now()) returning id into v_id;
 return v_id;
end; $function$;
create or replace function private.review_shift_swap_request(p_request_id uuid,p_status text)
returns void language plpgsql security definer set search_path='' as $function$
declare v public.shift_swap_requests%rowtype; v_role text; v_count integer;
begin
 if auth.uid() is null then raise exception 'Sign in to review shift swaps.'; end if;
 if p_status not in('approved','declined') then raise exception 'Choose approve or decline.'; end if;
 select * into v from public.shift_swap_requests where id=p_request_id for update;
 if not found then raise exception 'Shift swap request not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v.company_id,v.venue_id) then raise exception 'You cannot review swaps for this venue.'; end if;
 if v.status<>'pending' then raise exception 'This request has already been reviewed.'; end if;
 if p_status='approved' then
  if v.target_user_id is null then raise exception 'Choose a colleague before approving this swap.'; end if;
  if not exists(select 1 from public.company_memberships cm where cm.company_id=v.company_id and cm.user_id=v.target_user_id and cm.status='active'
   and (cm.role in('owner','admin') or exists(select 1 from public.venue_memberships vm where vm.company_id=v.company_id and vm.venue_id=v.venue_id and vm.user_id=cm.user_id))) then raise exception 'The colleague does not have access to this venue.'; end if;
  update public.rota_shifts set user_id=v.target_user_id,updated_at=now() where id=v.shift_id and company_id=v.company_id and venue_id=v.venue_id and user_id=v.requested_by and status='published';
  get diagnostics v_count=row_count;
  if v_count<>1 then raise exception 'The original shift is no longer available to swap.'; end if;
 end if;
 update public.shift_swap_requests set status=p_status,reviewed_by=auth.uid(),reviewed_at=now() where id=v.id;
end; $function$;
create or replace function public.review_shift_swap_request(p_request_id uuid,p_status text)
returns void language sql security invoker set search_path='' as $function$ select private.review_shift_swap_request(p_request_id,p_status); $function$;
revoke all on function private.clock_in_self(uuid,uuid,uuid) from public,anon;
revoke all on function private.review_shift_swap_request(uuid,text) from public,anon;
grant execute on function private.clock_in_self(uuid,uuid,uuid) to authenticated;
grant execute on function private.review_shift_swap_request(uuid,text) to authenticated;
revoke all on function public.clock_in_self(uuid,uuid,uuid) from public,anon;
revoke all on function public.review_shift_swap_request(uuid,text) from public,anon;
grant execute on function public.clock_in_self(uuid,uuid,uuid) to authenticated;
grant execute on function public.review_shift_swap_request(uuid,text) to authenticated;
