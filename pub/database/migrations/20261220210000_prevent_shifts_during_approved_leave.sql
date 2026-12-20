-- Keep rota scheduling and leave approval on the same staff-level advisory lock.
-- New or reassigned shifts cannot overlap approved leave.
create or replace function private.prevent_overlapping_staff_shifts()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_leave_start timestamptz;v_leave_end timestamptz;
begin
  if new.status<>'cancelled' then
    if not exists(select 1 from public.workspace_members wm
      where wm.workspace_id=new.workspace_id and wm.user_id=new.staff_user_id and wm.status='active') then
      raise exception 'Shift assignee must be an active member of this venue.';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(new.workspace_id::text||':'||new.staff_user_id::text,11981)
    );
    if exists(select 1 from public.staff_shifts existing
      where existing.workspace_id=new.workspace_id and existing.staff_user_id=new.staff_user_id
        and existing.status<>'cancelled'
        and existing.id<>coalesce(new.id,'00000000-0000-0000-0000-000000000000'::uuid)
        and existing.starts_at<new.ends_at and existing.ends_at>new.starts_at) then
      raise exception 'This team member already has an overlapping shift.' using errcode='23P01';
    end if;
    if exists(select 1 from public.staff_leave_requests leave
      where leave.workspace_id=new.workspace_id and leave.user_id=new.staff_user_id and leave.status='approved'
        and new.starts_at<((leave.ends_on+1)::timestamp at time zone 'Europe/London')
        and new.ends_at>(leave.starts_on::timestamp at time zone 'Europe/London')) then
      raise exception 'This shift overlaps approved annual leave for the selected team member.' using errcode='23P01';
    end if;
  end if;
  return new;
end;
$$;
