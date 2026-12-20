-- Enforce the role hierarchy at the database boundary, not just in the UI.
-- The workspace creator trigger uses a transaction-local flag for the one
-- bootstrap owner membership created before any member exists.
create or replace function private.add_workspace_creator_as_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform set_config('app.workspace_creator_membership', 'on', true);
  insert into public.workspace_members (workspace_id, user_id, role, status)
  values (new.id, new.created_by, 'owner', 'active');
  perform set_config('app.workspace_creator_membership', 'off', true);

  insert into public.workspace_labour_settings (workspace_id)
  values (new.id)
  on conflict (workspace_id) do nothing;

  return new;
end;
$function$;

create or replace function private.guard_workspace_membership_changes()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_other_active_owners integer;
  v_creator_id uuid;
begin
  if tg_op = 'INSERT' then
    if new.role not in ('owner','admin','manager','staff') then
      raise exception 'Invalid workspace role';
    end if;
    if new.status <> 'active' then
      raise exception 'New memberships must start active';
    end if;

    if coalesce(current_setting('app.workspace_creator_membership', true), 'off') = 'on' then
      select created_by into v_creator_id
      from public.workspaces where id = new.workspace_id;
      if new.role = 'owner' and new.user_id = v_creator_id then
        return new;
      end if;
      raise exception 'Invalid workspace creator membership';
    end if;

    if new.role in ('owner','admin') then
      if not private.has_workspace_role(new.workspace_id, array['owner']) then
        raise exception 'Only an owner can appoint an owner or administrator';
      end if;
    elsif not private.has_workspace_role(new.workspace_id, array['owner','admin']) then
      raise exception 'Only venue owners and admins can add team members';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id
      or new.workspace_id is distinct from old.workspace_id
      or new.user_id is distinct from old.user_id
      or new.joined_at is distinct from old.joined_at then
      raise exception 'Membership identity fields cannot be changed';
    end if;

    if new.role not in ('owner','admin','manager','staff') then
      raise exception 'Invalid workspace role';
    end if;
    if new.status not in ('active','inactive') then
      raise exception 'Invalid membership status';
    end if;
    if new.role in ('owner','admin')
      and not private.has_workspace_role(new.workspace_id, array['owner']) then
      raise exception 'Only an owner can appoint an owner or administrator';
    end if;

    if old.role = 'owner' and old.status = 'active'
      and (new.role <> 'owner' or new.status <> 'active') then
      select count(*) into v_other_active_owners
      from public.workspace_members m
      where m.workspace_id = old.workspace_id
        and m.role = 'owner'
        and m.status = 'active'
        and m.id <> old.id;
      if v_other_active_owners = 0 then
        raise exception 'A venue must retain at least one active owner';
      end if;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.role = 'owner' and old.status = 'active' then
      select count(*) into v_other_active_owners
      from public.workspace_members m
      where m.workspace_id = old.workspace_id
        and m.role = 'owner'
        and m.status = 'active'
        and m.id <> old.id;
      if v_other_active_owners = 0 then
        raise exception 'A venue must retain at least one active owner';
      end if;
    end if;
    return old;
  end if;

  return null;
end;
$function$;

drop trigger if exists guard_workspace_membership_changes on public.workspace_members;
create trigger guard_workspace_membership_changes
before insert or update or delete on public.workspace_members
for each row execute function private.guard_workspace_membership_changes();
