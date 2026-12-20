-- Approve a staff shift swap and update the rota in one transaction.
create or replace function public.approve_staff_shift_swap(p_request_id uuid)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare v_request public.staff_shift_swap_requests%rowtype; v_shift public.staff_shifts%rowtype;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  select * into v_request from public.staff_shift_swap_requests where id=p_request_id for update;
  if not found then raise exception 'shift_swap_request_not_found'; end if;
  if not private.has_workspace_role(v_request.workspace_id,array['owner','admin','manager']::text[]) then
    raise exception 'not_authorized' using errcode='42501';
  end if;
  if v_request.status<>'accepted' then raise exception 'shift_swap_must_be_accepted_before_approval'; end if;
  if v_request.target_user_id is null then raise exception 'shift_swap_needs_named_cover_person'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_request.workspace_id::text||':'||v_request.target_user_id::text,7224));
  select * into v_shift from public.staff_shifts
  where id=v_request.shift_id and workspace_id=v_request.workspace_id for update;
  if not found or v_shift.staff_user_id<>v_request.requester_user_id or v_shift.status<>'scheduled' then
    raise exception 'original_shift_has_changed';
  end if;
  if not exists(select 1 from public.workspace_members wm
    where wm.workspace_id=v_request.workspace_id and wm.user_id=v_request.target_user_id and wm.status='active') then
    raise exception 'cover_person_not_active_member';
  end if;
  if exists(select 1 from public.staff_shifts s
    where s.workspace_id=v_request.workspace_id and s.staff_user_id=v_request.target_user_id
      and s.id<>v_shift.id and s.status<>'cancelled'
      and s.starts_at<v_shift.ends_at and s.ends_at>v_shift.starts_at) then
    raise exception 'cover_person_has_overlapping_shift';
  end if;
  update public.staff_shifts set staff_user_id=v_request.target_user_id
  where id=v_shift.id and workspace_id=v_request.workspace_id;
  update public.staff_shift_swap_requests
  set status='approved',reviewed_by=auth.uid(),reviewed_at=clock_timestamp(),updated_at=clock_timestamp()
  where id=v_request.id and status='accepted';
  if not found then raise exception 'shift_swap_request_changed_during_approval'; end if;
  return v_shift.id;
end;
$$;
revoke all on function public.approve_staff_shift_swap(uuid) from public,anon;
grant execute on function public.approve_staff_shift_swap(uuid) to authenticated;
