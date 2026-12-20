-- Lock down shift-swap identity and let a staff member claim an open request safely.
drop policy if exists staff_shift_swap_update_participants_or_managers on public.staff_shift_swap_requests;
create policy staff_shift_swap_update_participants_or_managers on public.staff_shift_swap_requests
for update to authenticated
using (
  private.is_workspace_member(workspace_id)
  and (
    requester_user_id=(select auth.uid())
    or target_user_id=(select auth.uid())
    or (status='pending' and target_user_id is null)
    or private.has_workspace_role(workspace_id,array['owner','admin','manager']::text[])
  )
)
with check (
  private.is_workspace_member(workspace_id)
  and (
    ((status='accepted') and target_user_id=(select auth.uid()))
    or ((status='pending') and requester_user_id=(select auth.uid()))
    or ((status='cancelled') and (
      requester_user_id=(select auth.uid()) or target_user_id=(select auth.uid())
      or private.has_workspace_role(workspace_id,array['owner','admin','manager']::text[])
    ))
    or (status in ('approved','rejected') and private.has_workspace_role(workspace_id,array['owner','admin','manager']::text[]))
  )
);

create or replace function private.guard_staff_shift_swap_request()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_shift public.staff_shifts%rowtype;
begin
  if tg_op='INSERT' then
    if auth.uid() is null or new.requester_user_id<>auth.uid()
       or not private.is_workspace_member(new.workspace_id) then
      raise exception 'not_authorized' using errcode='42501';
    end if;
    if new.status<>'pending' or new.reviewed_by is not null or new.reviewed_at is not null then
      raise exception 'new_shift_swap_must_start_pending';
    end if;
    select * into v_shift from public.staff_shifts
    where id=new.shift_id and workspace_id=new.workspace_id and staff_user_id=auth.uid() and status='scheduled';
    if not found then raise exception 'shift_not_available_for_swap'; end if;
    if new.target_user_id is not null then
      if new.target_user_id=auth.uid() or not exists(select 1 from public.workspace_members wm
        where wm.workspace_id=new.workspace_id and wm.user_id=new.target_user_id and wm.status='active') then
        raise exception 'invalid_shift_swap_target';
      end if;
    end if;
    new.updated_at:=clock_timestamp();
    return new;
  end if;

  if new.workspace_id is distinct from old.workspace_id
     or new.shift_id is distinct from old.shift_id
     or new.requester_user_id is distinct from old.requester_user_id
     or new.created_at is distinct from old.created_at
     or new.message is distinct from old.message then
    raise exception 'shift_swap_request_identity_is_immutable';
  end if;
  if old.status not in ('pending','accepted') then raise exception 'shift_swap_request_is_closed'; end if;
  if old.status='pending' and new.status='accepted' then
    if old.target_user_id is null then
      if new.target_user_id<>auth.uid() or new.target_user_id=old.requester_user_id
         or not exists(select 1 from public.workspace_members wm where wm.workspace_id=old.workspace_id and wm.user_id=auth.uid() and wm.status='active') then
        raise exception 'only_an_active_team_member_can_claim_this_open_swap' using errcode='42501';
      end if;
    elsif new.target_user_id is distinct from old.target_user_id or old.target_user_id<>auth.uid() then
      raise exception 'only_the_named_cover_person_can_accept_this_swap' using errcode='42501';
    end if;
    if new.reviewed_by is not null or new.reviewed_at is not null then raise exception 'acceptance_does_not_set_manager_review'; end if;
  elsif old.status='pending' and new.status='rejected' then
    if not private.has_workspace_role(old.workspace_id,array['owner','admin','manager']::text[]) then raise exception 'not_authorized' using errcode='42501'; end if;
    if new.target_user_id is distinct from old.target_user_id then raise exception 'shift_swap_target_is_immutable'; end if;
    new.reviewed_by:=auth.uid();new.reviewed_at:=clock_timestamp();
  elsif old.status='pending' and new.status='cancelled' then
    if old.requester_user_id<>auth.uid() and not private.has_workspace_role(old.workspace_id,array['owner','admin','manager']::text[]) then raise exception 'not_authorized' using errcode='42501'; end if;
    if new.target_user_id is distinct from old.target_user_id then raise exception 'shift_swap_target_is_immutable'; end if;
  elsif old.status='accepted' and new.status='approved' then
    if not private.has_workspace_role(old.workspace_id,array['owner','admin','manager']::text[]) then raise exception 'not_authorized' using errcode='42501'; end if;
    if new.target_user_id is distinct from old.target_user_id then raise exception 'shift_swap_target_is_immutable'; end if;
    new.reviewed_by:=auth.uid();new.reviewed_at:=clock_timestamp();
  elsif old.status='accepted' and new.status='cancelled' then
    if old.requester_user_id<>auth.uid() and old.target_user_id<>auth.uid()
       and not private.has_workspace_role(old.workspace_id,array['owner','admin','manager']::text[]) then raise exception 'not_authorized' using errcode='42501'; end if;
    if new.target_user_id is distinct from old.target_user_id then raise exception 'shift_swap_target_is_immutable'; end if;
  else
    raise exception 'invalid_shift_swap_status_transition';
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end;
$$;

drop trigger if exists trg_guard_staff_shift_swap_request on public.staff_shift_swap_requests;
create trigger trg_guard_staff_shift_swap_request before insert or update on public.staff_shift_swap_requests
for each row execute function private.guard_staff_shift_swap_request();
