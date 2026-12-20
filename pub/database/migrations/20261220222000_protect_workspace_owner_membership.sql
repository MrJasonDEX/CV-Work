-- Keep workspace membership identity stable and prevent the last active owner
-- from being demoted or removed.
create or replace function private.guard_workspace_membership_changes()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_other_active_owners integer;
begin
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
before update or delete on public.workspace_members
for each row execute function private.guard_workspace_membership_changes();
