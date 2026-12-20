-- Make staff clock-in, break transitions and clock-out atomic.
-- All RPCs execute as the caller and remain subject to the workspace RLS policies.

create or replace function public.staff_clock_in(p_workspace_id uuid,p_shift_id uuid default null)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare v_entry_id uuid;
begin
  if auth.uid() is null or not private.is_workspace_member(p_workspace_id) then
    raise exception 'not_authorized' using errcode='42501';
  end if;
  if p_shift_id is not null and not exists (
    select 1 from public.staff_shifts s
    where s.id=p_shift_id and s.workspace_id=p_workspace_id
      and s.staff_user_id=auth.uid() and s.status='scheduled'
  ) then raise exception 'invalid_shift_for_clock_in' using errcode='22023'; end if;
  insert into public.staff_time_entries(workspace_id,user_id,shift_id)
  values(p_workspace_id,auth.uid(),p_shift_id) returning id into v_entry_id;
  return v_entry_id;
end;
$$;

create or replace function public.staff_set_break(p_time_entry_id uuid,p_action text)
returns text language plpgsql security invoker set search_path = ''
as $$
declare v_entry public.staff_time_entries%rowtype; v_break_id uuid;
begin
  if auth.uid() is null or p_action not in ('start','end') then
    raise exception 'invalid_break_action' using errcode='22023';
  end if;
  select * into v_entry from public.staff_time_entries
  where id=p_time_entry_id and user_id=auth.uid() for update;
  if not found or v_entry.clocked_out_at is not null then
    raise exception 'active_time_entry_not_found' using errcode='42501';
  end if;
  if p_action='start' then
    if v_entry.status<>'clocked_in' then raise exception 'not_currently_clocked_in'; end if;
    insert into public.staff_time_entry_breaks(time_entry_id) values(v_entry.id);
    update public.staff_time_entries set status='on_break' where id=v_entry.id;
    return 'on_break';
  end if;
  if v_entry.status<>'on_break' then raise exception 'not_currently_on_break'; end if;
  select id into v_break_id from public.staff_time_entry_breaks
  where time_entry_id=v_entry.id and ended_at is null for update;
  if v_break_id is null then raise exception 'open_break_not_found'; end if;
  update public.staff_time_entry_breaks set ended_at=clock_timestamp() where id=v_break_id;
  update public.staff_time_entries set status='clocked_in' where id=v_entry.id;
  return 'clocked_in';
end;
$$;

create or replace function public.staff_clock_out(p_time_entry_id uuid)
returns timestamptz language plpgsql security invoker set search_path = ''
as $$
declare v_entry public.staff_time_entries%rowtype; v_break_id uuid; v_clocked_out timestamptz:=clock_timestamp();
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  select * into v_entry from public.staff_time_entries
  where id=p_time_entry_id and user_id=auth.uid() for update;
  if not found or v_entry.clocked_out_at is not null then
    raise exception 'active_time_entry_not_found' using errcode='42501';
  end if;
  select id into v_break_id from public.staff_time_entry_breaks
  where time_entry_id=v_entry.id and ended_at is null for update;
  if v_break_id is not null then
    update public.staff_time_entry_breaks set ended_at=v_clocked_out where id=v_break_id;
  end if;
  update public.staff_time_entries set clocked_out_at=v_clocked_out,status='completed'
  where id=v_entry.id;
  return v_clocked_out;
end;
$$;

revoke all on function public.staff_clock_in(uuid,uuid) from public,anon;
revoke all on function public.staff_set_break(uuid,text) from public,anon;
revoke all on function public.staff_clock_out(uuid) from public,anon;
grant execute on function public.staff_clock_in(uuid,uuid) to authenticated;
grant execute on function public.staff_set_break(uuid,text) to authenticated;
grant execute on function public.staff_clock_out(uuid) to authenticated;
