-- Close cross-workspace integrity gaps and enforce rota/break rules at the database boundary.
create or replace function private.prevent_overlapping_staff_shifts()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status <> 'cancelled' then
    if not exists(select 1 from public.workspace_members wm where wm.workspace_id=new.workspace_id and wm.user_id=new.staff_user_id and wm.status='active') then
      raise exception 'Shift assignee must be an active member of this venue.';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.workspace_id::text||':'||new.staff_user_id::text,7221));
    if exists(select 1 from public.staff_shifts existing where existing.workspace_id=new.workspace_id and existing.staff_user_id=new.staff_user_id
      and existing.status<>'cancelled' and existing.id<>coalesce(new.id,'00000000-0000-0000-0000-000000000000'::uuid)
      and existing.starts_at<new.ends_at and existing.ends_at>new.starts_at) then
      raise exception 'This team member already has an overlapping shift.' using errcode='23P01';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists prevent_overlapping_staff_shifts on public.staff_shifts;
create trigger prevent_overlapping_staff_shifts before insert or update of workspace_id,staff_user_id,starts_at,ends_at,status on public.staff_shifts
for each row execute function private.prevent_overlapping_staff_shifts();
revoke all on function private.prevent_overlapping_staff_shifts() from public,anon,authenticated;

create unique index if not exists staff_time_entry_breaks_one_open_per_entry_uidx
on public.staff_time_entry_breaks(time_entry_id) where ended_at is null;

create or replace function private.guard_staff_time_entry_breaks()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid; v_workspace_id uuid; v_clocked_out_at timestamptz;
begin
  if tg_op='INSERT' then
    select e.user_id,e.workspace_id,e.clocked_out_at into v_user_id,v_workspace_id,v_clocked_out_at
    from public.staff_time_entries e where e.id=new.time_entry_id for update;
    if not found or v_user_id<>auth.uid() or v_clocked_out_at is not null then raise exception 'Only the clocked-in team member can start a break.'; end if;
    if new.ended_at is not null or new.started_at>now()+interval '2 minutes' then raise exception 'Invalid break start time.'; end if;
    return new;
  elsif tg_op='UPDATE' then
    if new.time_entry_id<>old.time_entry_id or new.started_at<>old.started_at or new.created_at<>old.created_at then raise exception 'Break identity and start time cannot be changed.'; end if;
    select e.user_id,e.workspace_id,e.clocked_out_at into v_user_id,v_workspace_id,v_clocked_out_at from public.staff_time_entries e where e.id=old.time_entry_id;
    if v_user_id<>auth.uid() or v_clocked_out_at is not null or old.ended_at is not null then raise exception 'This break cannot be changed.'; end if;
    if new.ended_at is null or new.ended_at<=old.started_at or new.ended_at>now()+interval '2 minutes' then raise exception 'End the break using the current time.'; end if;
    return new;
  end if;
  return old;
end;
$$;
drop trigger if exists guard_staff_time_entry_breaks on public.staff_time_entry_breaks;
create trigger guard_staff_time_entry_breaks before insert or update on public.staff_time_entry_breaks
for each row execute function private.guard_staff_time_entry_breaks();
revoke all on function private.guard_staff_time_entry_breaks() from public,anon,authenticated;

create or replace function private.guard_purchase_order_line_workspace()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_order_workspace uuid; v_item_workspace uuid;
begin
  select po.workspace_id into v_order_workspace from public.purchase_orders po where po.id=new.purchase_order_id;
  if v_order_workspace is null then raise exception 'Purchase order not found.'; end if;
  if new.stock_item_id is not null then
    select si.workspace_id into v_item_workspace from public.stock_items si where si.id=new.stock_item_id;
    if v_item_workspace is null or v_item_workspace<>v_order_workspace then raise exception 'An order line can only link to stock from the same venue.'; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_purchase_order_line_workspace on public.purchase_order_lines;
create trigger guard_purchase_order_line_workspace before insert or update of purchase_order_id,stock_item_id on public.purchase_order_lines
for each row execute function private.guard_purchase_order_line_workspace();
revoke all on function private.guard_purchase_order_line_workspace() from public,anon,authenticated;
