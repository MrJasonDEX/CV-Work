-- Preserve handover authorship and make note lifecycle updates auditable.
create or replace function private.guard_handover_note_updates()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op='INSERT' then
    if auth.uid() is null or new.created_by is distinct from auth.uid()
       or not private.is_workspace_member(new.workspace_id) then raise exception 'not_authorized' using errcode='42501'; end if;
    if new.status<>'open' then raise exception 'new_handover_note_must_start_open'; end if;
    if new.assigned_to is not null and not exists(
      select 1 from public.workspace_members wm where wm.workspace_id=new.workspace_id
      and wm.user_id=new.assigned_to and wm.status='active'
    ) then raise exception 'handover_assignee_must_be_an_active_member'; end if;
    new.created_at:=clock_timestamp();new.updated_at:=clock_timestamp();
    return new;
  end if;
  if new.workspace_id is distinct from old.workspace_id
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'A handover note cannot be moved or reassigned.';
  end if;
  if old.status='archived' then raise exception 'An archived handover note cannot be changed.'; end if;
  if new.status not in ('open','in_progress','resolved','archived') then raise exception 'Invalid handover status.'; end if;
  if new.assigned_to is not null and not exists(
    select 1 from public.workspace_members wm where wm.workspace_id=new.workspace_id
    and wm.user_id=new.assigned_to and wm.status='active'
  ) then raise exception 'Handover assignee must be an active member.'; end if;
  new.updated_at:=clock_timestamp();
  return new;
end;
$$;

drop trigger if exists trg_guard_handover_note_updates on public.handover_notes;
create trigger trg_guard_handover_note_updates before insert or update on public.handover_notes
for each row execute function private.guard_handover_note_updates();
