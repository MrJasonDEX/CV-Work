-- Review access requests and create the staff membership in one transaction.
-- Managers may see pending requests but only owners/admins can approve or reject.
drop policy if exists access_requests_review_managers on public.access_requests;
create policy access_requests_review_owners_admins
on public.access_requests
for update
to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin']))
with check (private.has_workspace_role(workspace_id, array['owner','admin']));

create or replace function public.review_access_request(p_request_id uuid, p_decision text)
returns void
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_workspace_id uuid;
  v_user_id uuid;
  v_status text;
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;
  if p_decision not in ('approved','rejected') then
    raise exception 'Decision must be approved or rejected';
  end if;

  select workspace_id, user_id, status
    into v_workspace_id, v_user_id, v_status
  from public.access_requests
  where id = p_request_id
  for update;

  if v_workspace_id is null then
    raise exception 'Access request not found';
  end if;
  if not private.has_workspace_role(v_workspace_id, array['owner','admin']) then
    raise exception 'Only venue owners and admins can review access requests';
  end if;
  if v_status <> 'pending' then
    raise exception 'This access request has already been reviewed';
  end if;

  if p_decision = 'approved' then
    if exists (
      select 1 from public.workspace_members
      where workspace_id = v_workspace_id and user_id = v_user_id
    ) then
      raise exception 'This person already has a membership in the venue';
    end if;

    insert into public.workspace_members(workspace_id, user_id, role, status)
    values (v_workspace_id, v_user_id, 'staff', 'active');
  end if;

  update public.access_requests
  set status = p_decision,
      reviewed_by = v_actor,
      reviewed_at = now()
  where id = p_request_id;
end;
$function$;

revoke all on function public.review_access_request(uuid,text) from public, anon;
grant execute on function public.review_access_request(uuid,text) to authenticated;
