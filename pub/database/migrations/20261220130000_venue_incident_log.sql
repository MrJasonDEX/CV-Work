-- Confidential, auditable incident log with reporter-only visibility for staff.
create table if not exists public.venue_incidents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  category text not null check (category in ('safety','customer','staff','property','security','licensing','other')),
  severity text not null default 'medium' check (severity in ('low','medium','high','critical')),
  status text not null default 'open' check (status in ('open','investigating','resolved')),
  title text not null check (length(btrim(title)) between 3 and 160),
  occurred_at timestamptz not null default now(),
  location text,
  details text not null check (length(btrim(details)) between 3 and 8000),
  immediate_action text,
  manager_notes text,
  reported_by uuid not null references auth.users(id),
  assigned_to uuid references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists venue_incidents_workspace_status_created_idx
  on public.venue_incidents(workspace_id,status,created_at desc);
create index if not exists venue_incidents_reporter_created_idx
  on public.venue_incidents(workspace_id,reported_by,created_at desc);

alter table public.venue_incidents enable row level security;
drop policy if exists venue_incidents_select_reporter_or_managers on public.venue_incidents;
create policy venue_incidents_select_reporter_or_managers on public.venue_incidents
for select to authenticated using (
  private.is_workspace_member(workspace_id)
  and (
    reported_by=(select auth.uid())
    or private.has_workspace_role(workspace_id,array['owner','admin','manager']::text[])
  )
);
drop policy if exists venue_incidents_insert_reporter on public.venue_incidents;
create policy venue_incidents_insert_reporter on public.venue_incidents
for insert to authenticated with check (
  reported_by=(select auth.uid()) and private.is_workspace_member(workspace_id)
);
drop policy if exists venue_incidents_update_managers on public.venue_incidents;
create policy venue_incidents_update_managers on public.venue_incidents
for update to authenticated using (
  private.has_workspace_role(workspace_id,array['owner','admin','manager']::text[])
) with check (
  private.has_workspace_role(workspace_id,array['owner','admin','manager']::text[])
);

create or replace function private.guard_venue_incident_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.workspace_id is distinct from old.workspace_id
     or new.reported_by is distinct from old.reported_by
     or new.category is distinct from old.category
     or new.severity is distinct from old.severity
     or new.title is distinct from old.title
     or new.occurred_at is distinct from old.occurred_at
     or new.location is distinct from old.location
     or new.details is distinct from old.details
     or new.immediate_action is distinct from old.immediate_action
     or new.created_at is distinct from old.created_at then
    raise exception 'Original incident report details are immutable; add manager notes instead.';
  end if;
  if new.status not in ('open','investigating','resolved') then raise exception 'Invalid incident status.'; end if;
  new.reviewed_by:=auth.uid();
  new.reviewed_at:=clock_timestamp();
  if new.status='resolved' then
    new.resolved_at:=coalesce(old.resolved_at,clock_timestamp());
  else
    new.resolved_at:=null;
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end;
$$;

drop trigger if exists trg_guard_venue_incident_update on public.venue_incidents;
create trigger trg_guard_venue_incident_update before update on public.venue_incidents
for each row execute function private.guard_venue_incident_update();

grant select,insert,update on public.venue_incidents to authenticated;
revoke all on public.venue_incidents from anon;
