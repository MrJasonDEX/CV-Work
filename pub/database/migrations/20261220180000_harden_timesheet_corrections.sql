-- Preserve staff identity and validate manager timesheet corrections.
create or replace function public.guard_staff_time_entry_updates()
returns trigger language plpgsql set search_path = ''
as $$
declare v_is_manager boolean;
begin
  if new.workspace_id is distinct from old.workspace_id
     or new.user_id is distinct from old.user_id
     or new.shift_id is distinct from old.shift_id
     or new.created_at is distinct from old.created_at
     or new.notes is distinct from old.notes then
    raise exception 'A time entry cannot be moved, reassigned or have its original notes changed.';
  end if;
  v_is_manager:=private.has_workspace_role(old.workspace_id,array['owner','admin','manager']::text[]);

  if v_is_manager then
    if new.status='corrected' then
      if new.clocked_out_at is null or new.clocked_out_at<=new.clocked_in_at
         or new.break_minutes<0
         or new.break_minutes>((extract(epoch from (new.clocked_out_at-new.clocked_in_at))/60)::integer)
         or length(coalesce(btrim(new.manager_note),''))<3 then
        raise exception 'A correction needs valid closed shift times, a valid break and a reason.';
      end if;
      new.corrected_by:=auth.uid();
      new.corrected_at:=clock_timestamp();
    elsif new.clocked_in_at is distinct from old.clocked_in_at
       or new.clocked_out_at is distinct from old.clocked_out_at
       or new.break_minutes is distinct from old.break_minutes
       or new.manager_note is distinct from old.manager_note
       or new.corrected_by is distinct from old.corrected_by
       or new.corrected_at is distinct from old.corrected_at
       or new.status is distinct from old.status then
      raise exception 'Use the audited timesheet correction workflow.';
    end if;
  elsif auth.uid()=old.user_id then
    if new.clocked_in_at is distinct from old.clocked_in_at
       or new.break_minutes is distinct from old.break_minutes
       or new.manager_note is distinct from old.manager_note
       or new.corrected_by is distinct from old.corrected_by
       or new.corrected_at is distinct from old.corrected_at then
      raise exception 'Staff can only clock out and change their break status. Ask a manager to correct a timesheet.';
    end if;
    if old.clocked_out_at is not null then raise exception 'A completed time entry cannot be changed by staff.'; end if;
    if new.clocked_out_at is not null and new.clocked_out_at<=old.clocked_in_at then
      raise exception 'Clock-out must be after clock-in.';
    end if;
    if new.status not in ('clocked_in','on_break','completed') then raise exception 'Invalid staff time entry status.'; end if;
  else
    raise exception 'not_authorized' using errcode='42501';
  end if;

  if new.status in ('clocked_in','on_break') and new.clocked_out_at is not null then
    raise exception 'An active time entry cannot have a clock-out time.';
  end if;
  if new.status in ('completed','corrected') and new.clocked_out_at is null then
    raise exception 'A completed time entry must have a clock-out time.';
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end;
$$;
