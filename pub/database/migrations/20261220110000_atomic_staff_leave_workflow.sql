-- Keep leave submission and manager review race-safe and auditable.
create or replace function public.submit_staff_leave_request(
  p_workspace_id uuid,p_starts_on date,p_ends_on date,p_reason text default null
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare v_request_id uuid;
begin
  if auth.uid() is null or not private.is_workspace_member(p_workspace_id) then
    raise exception 'not_authorized' using errcode='42501';
  end if;
  if p_starts_on is null or p_ends_on is null or p_ends_on<p_starts_on
     or p_ends_on-p_starts_on>366 then
    raise exception 'invalid_leave_date_range' using errcode='22023';
  end if;
  if length(coalesce(p_reason,''))>2000 then
    raise exception 'leave_reason_too_long' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_workspace_id::text||':'||auth.uid()::text,11981));
  if exists(select 1 from public.staff_leave_requests r
    where r.workspace_id=p_workspace_id and r.user_id=auth.uid()
      and r.status in ('pending','approved')
      and r.starts_on<=p_ends_on and r.ends_on>=p_starts_on) then
    raise exception 'leave_request_dates_overlap' using errcode='23505';
  end if;
  insert into public.staff_leave_requests(workspace_id,user_id,starts_on,ends_on,reason)
  values(p_workspace_id,auth.uid(),p_starts_on,p_ends_on,nullif(pg_catalog.btrim(p_reason),''))
  returning id into v_request_id;
  return v_request_id;
end;
$$;

create or replace function public.review_staff_leave_request(
  p_request_id uuid,p_decision text,p_allow_shift_conflicts boolean default false
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare v_request public.staff_leave_requests%rowtype;
  v_conflict_count integer;
  v_start timestamptz;
  v_end timestamptz;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  if p_decision not in ('approved','rejected') then
    raise exception 'invalid_leave_decision' using errcode='22023';
  end if;
  select * into v_request from public.staff_leave_requests where id=p_request_id for update;
  if not found then raise exception 'leave_request_not_found' using errcode='P0002'; end if;
  if not private.has_workspace_role(v_request.workspace_id,array['owner','admin','manager']::text[]) then
    raise exception 'not_authorized' using errcode='42501';
  end if;
  if v_request.status<>'pending' then raise exception 'leave_request_already_reviewed'; end if;
  if p_decision='approved' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_request.workspace_id::text||':'||v_request.user_id::text,11981));
    v_start:=v_request.starts_on::timestamp at time zone 'Europe/London';
    v_end:=(v_request.ends_on+1)::timestamp at time zone 'Europe/London';
    select count(*) into v_conflict_count from public.staff_shifts s
    where s.workspace_id=v_request.workspace_id and s.staff_user_id=v_request.user_id
      and s.status not in ('cancelled','completed')
      and s.starts_at<v_end and s.ends_at>v_start;
    if v_conflict_count>0 and not coalesce(p_allow_shift_conflicts,false) then
      raise exception 'leave_overlaps_scheduled_shifts' using errcode='23514',
        detail=v_conflict_count::text;
    end if;
  end if;
  update public.staff_leave_requests
  set status=p_decision,reviewed_by=auth.uid(),reviewed_at=clock_timestamp(),updated_at=clock_timestamp()
  where id=v_request.id and status='pending';
  if not found then raise exception 'leave_request_changed_during_review'; end if;
  return p_decision;
end;
$$;

revoke all on function public.submit_staff_leave_request(uuid,date,date,text) from public,anon;
revoke all on function public.review_staff_leave_request(uuid,text,boolean) from public,anon;
grant execute on function public.submit_staff_leave_request(uuid,date,date,text) to authenticated;
grant execute on function public.review_staff_leave_request(uuid,text,boolean) to authenticated;
