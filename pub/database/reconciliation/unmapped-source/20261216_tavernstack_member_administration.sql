-- Tighten invitation permissions and add controlled member administration.
drop policy if exists "Managers can create invitations" on public.company_invitations;
create policy "Managers can create invitations"
on public.company_invitations for insert to authenticated
with check (
  invited_by = (select auth.uid())
  and (
    private.has_company_role(company_id, array['owner','admin'])
    or (
      role in ('manager','staff')
      and private.has_company_role(company_id, array['manager'])
    )
  )
);

drop policy if exists "Managers can update invitations" on public.company_invitations;
revoke update on public.company_invitations from authenticated;

create or replace function public.set_company_member_role(
  p_company_id uuid,
  p_member_user_id uuid,
  p_new_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_role text;
  v_target_role text;
begin
  if auth.uid() is null then raise exception 'Sign in to manage team access.'; end if;
  if p_new_role is null or p_new_role not in ('admin','manager','staff') then raise exception 'That access level is not available.'; end if;
  if p_member_user_id = auth.uid() then raise exception 'You cannot change your own access level.'; end if;

  select role into v_actor_role
  from public.company_memberships
  where company_id = p_company_id and user_id = auth.uid() and status = 'active';

  if coalesce(v_actor_role,'') not in ('owner','admin') then raise exception 'You do not have permission to manage team access.'; end if;

  select role into v_target_role
  from public.company_memberships
  where company_id = p_company_id and user_id = p_member_user_id and status = 'active'
  for update;

  if not found then raise exception 'That team member could not be found.'; end if;
  if v_target_role = 'owner' then raise exception 'The company owner role cannot be changed here.'; end if;
  if v_actor_role = 'admin' and (v_target_role = 'admin' or p_new_role = 'admin') then
    raise exception 'Only the company owner can change administrator access.';
  end if;

  update public.company_memberships
  set role = p_new_role
  where company_id = p_company_id and user_id = p_member_user_id;
end;
$$;
revoke all on function public.set_company_member_role(uuid,uuid,text) from public,anon;
grant execute on function public.set_company_member_role(uuid,uuid,text) to authenticated;

create or replace function public.set_company_member_status(
  p_company_id uuid,
  p_member_user_id uuid,
  p_new_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_role text;
  v_target_role text;
begin
  if auth.uid() is null then raise exception 'Sign in to manage team access.'; end if;
  if p_new_status is null or p_new_status not in ('active','suspended') then raise exception 'That membership status is not available.'; end if;
  if p_member_user_id = auth.uid() then raise exception 'You cannot suspend your own account.'; end if;

  select role into v_actor_role
  from public.company_memberships
  where company_id = p_company_id and user_id = auth.uid() and status = 'active';

  if v_actor_role not in ('owner','admin') then raise exception 'You do not have permission to manage team access.'; end if;

  select role into v_target_role
  from public.company_memberships
  where company_id = p_company_id and user_id = p_member_user_id
  for update;

  if not found then raise exception 'That team member could not be found.'; end if;
  if v_target_role = 'owner' then raise exception 'The company owner cannot be suspended here.'; end if;
  if v_actor_role = 'admin' and v_target_role = 'admin' then raise exception 'Only the company owner can manage another administrator.'; end if;

  update public.company_memberships
  set status = p_new_status
  where company_id = p_company_id and user_id = p_member_user_id;
end;
$$;
revoke all on function public.set_company_member_status(uuid,uuid,text) from public,anon;
grant execute on function public.set_company_member_status(uuid,uuid,text) to authenticated;
