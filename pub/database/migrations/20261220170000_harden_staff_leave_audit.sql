-- Keep submitted leave dates and reasons immutable; managers only decide pending requests.
create or replace function private.guard_staff_leave_request()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op='INSERT' then
    if auth.uid() is null or new.user_id is distinct from auth.uid()
       or not private.is_workspace_member(new.workspace_id) then raise exception 'not_authorized' using errcode='42501'; end if;
    if new.status<>'pending' or new.reviewed_by is not null or new.reviewed_at is not null then
      raise exception 'new_leave_request_must_be_pending';
    end if;
    if new.starts_on is null or new.ends_on is null or new.ends_on<new.starts_on
       or new.ends_on-new.starts_on>366 or length(coalesce(new.reason,''))>2000 then
      raise exception 'invalid_leave_request_details' using errcode='22023';
    end if;
    new.created_at:=clock_timestamp();new.updated_at:=clock_timestamp();
    new.reviewed_by:=null;new.reviewed_at:=null;
    return new;
  end if;
  if new.workspace_id is distinct from old.workspace_id
     or new.user_id is distinct from old.user_id
     or new.starts_on is distinct from old.starts_on
     or new.ends_on is distinct from old.ends_on
     or new.reason is distinct from old.reason
     or new.created_at is distinct from old.created_at then
    raise exception 'Leave request details are immutable after submission.';
  end if;
  if old.status<>'pending' then raise exception 'A reviewed leave request cannot be changed.'; end if;
  if new.status not in ('approved','rejected') then raise exception 'Invalid leave decision.'; end if;
  if not private.has_workspace_role(old.workspace_id,array['owner','admin','manager']::text[]) then
    raise exception 'not_authorized' using errcode='42501';
  end if;
  new.reviewed_by:=auth.uid();new.reviewed_at:=clock_timestamp();new.updated_at:=clock_timestamp();
  return new;
end;
$$;

drop trigger if exists trg_guard_staff_leave_request on public.staff_leave_requests;
create trigger trg_guard_staff_leave_request before insert or update on public.staff_leave_requests
for each row execute function private.guard_staff_leave_request();
