-- Preserve original maintenance reports and constrain who can edit task details.
create or replace function private.guard_maintenance_task_updates()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_manager boolean;v_reporter boolean;v_assignee boolean;
begin
  if tg_op='INSERT' then
    if auth.uid() is null or new.reported_by is distinct from auth.uid()
       or not private.is_workspace_member(new.workspace_id) then raise exception 'not_authorized' using errcode='42501'; end if;
    if new.status<>'open' or new.completed_at is not null then raise exception 'new_maintenance_task_must_start_open'; end if;
    if new.assigned_to is not null and not exists(
      select 1 from public.workspace_members wm where wm.workspace_id=new.workspace_id
      and wm.user_id=new.assigned_to and wm.status='active'
    ) then raise exception 'assignee_must_be_an_active_workspace_member'; end if;
    new.created_at:=clock_timestamp();new.updated_at:=clock_timestamp();
    return new;
  end if;
  if new.workspace_id is distinct from old.workspace_id
     or new.reported_by is distinct from old.reported_by
     or new.created_at is distinct from old.created_at then
    raise exception 'A maintenance report cannot be moved or reassigned.';
  end if;
  if new.status not in ('open','in_progress','waiting','completed','cancelled') then raise exception 'Invalid maintenance status.'; end if;
  v_manager:=private.has_workspace_role(old.workspace_id,array['owner','admin','manager']::text[]);
  v_reporter:=auth.uid()=old.reported_by;
  v_assignee:=auth.uid()=old.assigned_to;
  if not v_manager and not v_reporter and not v_assignee then raise exception 'not_authorized' using errcode='42501'; end if;
  if not v_manager then
    if new.assigned_to is distinct from old.assigned_to then raise exception 'Only managers can reassign maintenance tasks.'; end if;
    if not v_reporter and (
      new.title is distinct from old.title or new.description is distinct from old.description
      or new.location is distinct from old.location or new.priority is distinct from old.priority
      or new.due_at is distinct from old.due_at
    ) then raise exception 'Only the reporter or a manager can edit task details.'; end if;
    if old.status in ('completed','cancelled') and new.status is distinct from old.status then
      raise exception 'Only managers can reopen a closed maintenance task.';
    end if;
  end if;
  if new.assigned_to is not null and not exists(
    select 1 from public.workspace_members wm where wm.workspace_id=new.workspace_id
    and wm.user_id=new.assigned_to and wm.status='active'
  ) then raise exception 'Assignee must be an active workspace member.'; end if;
  if new.status='completed' then new.completed_at:=coalesce(old.completed_at,clock_timestamp());
  else new.completed_at:=null; end if;
  new.updated_at:=clock_timestamp();
  return new;
end;
$$;

drop trigger if exists trg_guard_maintenance_task_updates on public.maintenance_tasks;
create trigger trg_guard_maintenance_task_updates before insert or update on public.maintenance_tasks
for each row execute function private.guard_maintenance_task_updates();
