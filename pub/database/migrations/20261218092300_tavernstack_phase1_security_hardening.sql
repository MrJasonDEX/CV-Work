-- TavernStack Phase 1: enforce venue scope at the database boundary.
-- Option (i): direct UPDATE on public.venues is revoked; all venue writes use the RPC.

create or replace function private.save_company_venue(
  p_company_id uuid, p_venue_id uuid, p_name text, p_address text,
  p_timezone text, p_status text default 'active'
) returns uuid
language plpgsql security definer set search_path = ''
as $function$
declare v_role text; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to manage venues.'; end if;
  select role into v_role from public.company_memberships
  where company_id=p_company_id and user_id=auth.uid() and status='active';
  if coalesce(v_role,'') not in ('owner','admin','manager') then
    raise exception 'You do not have permission to manage venues.';
  end if;

  -- Managers may create venues as before, but may edit only assigned venues.
  -- Owners and admins retain company-wide access.
  if v_role='manager' and p_venue_id is not null
     and not private.can_access_venue(p_company_id,p_venue_id) then
    raise exception 'You can only edit venues assigned to you.';
  end if;

  if p_name is null or char_length(btrim(p_name)) not between 2 and 120 then
    raise exception 'Venue name must be between 2 and 120 characters.';
  end if;
  if coalesce(p_timezone,'') not in ('Europe/London','Europe/Dublin','UTC') then
    if not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone) then
      raise exception 'Choose a valid time zone.';
    end if;
  end if;
  if p_status not in ('active','inactive') then raise exception 'Invalid venue status.'; end if;

  -- Preserve the existing owner/admin-only deactivation rule.
  if v_role='manager' and p_status <> 'active'
     and (p_venue_id is null or not exists(
       select 1 from public.venues
       where id=p_venue_id and company_id=p_company_id and status=p_status
     )) then
    raise exception 'Only an owner or administrator can deactivate a venue.';
  end if;

  if p_venue_id is null then
    insert into public.venues(company_id,name,address,timezone,status)
    values(p_company_id,btrim(p_name),nullif(btrim(p_address),''),p_timezone,p_status)
    returning id into v_id;
  else
    update public.venues
    set name=btrim(p_name),address=nullif(btrim(p_address),''),timezone=p_timezone,
        status=case when v_role in ('owner','admin') then p_status else status end,
        updated_at=now()
    where id=p_venue_id and company_id=p_company_id
    returning id into v_id;
    if v_id is null then raise exception 'Venue not found in this company.'; end if;
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'A venue with that name already exists in this company.';
end;
$function$;

revoke all on function private.save_company_venue(uuid,uuid,text,text,text,text)
  from public,anon,authenticated;
grant execute on function private.save_company_venue(uuid,uuid,text,text,text,text)
  to authenticated;

-- A venue cannot be reassigned to another company, even via privileged SQL paths.
create or replace function private.prevent_venue_company_change()
returns trigger language plpgsql set search_path=''
as $function$
begin
  if new.company_id is distinct from old.company_id then
    raise exception using errcode='23514',
      message='A venue cannot be reassigned to another company after creation.';
  end if;
  return new;
end;
$function$;
revoke all on function private.prevent_venue_company_change() from public,anon,authenticated;
drop trigger if exists venues_company_id_immutable on public.venues;
create trigger venues_company_id_immutable
before update of company_id on public.venues
for each row execute function private.prevent_venue_company_change();

-- Option (i): force all venue updates through public.save_company_venue().
drop policy if exists "Company managers can update venues" on public.venues;
revoke update on table public.venues from public,anon,authenticated;
revoke update (id,company_id,name,address,timezone,status,created_at,updated_at)
  on table public.venues from public,anon,authenticated;

-- Replace legacy documents policies with company/venue path checks.
-- Object path convention: company_uuid/venue_uuid/<file-or-subpath>.
drop policy if exists tavernstack_documents_select on storage.objects;
drop policy if exists tavernstack_documents_upload on storage.objects;
drop policy if exists tavernstack_documents_update on storage.objects;
drop policy if exists tavernstack_documents_delete on storage.objects;

create policy tavernstack_documents_select on storage.objects
for select to authenticated using (
 bucket_id='tavernstack-documents'
 and case
  when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then private.has_company_role(((storage.foldername(name))[1])::uuid,array['owner','admin','manager'])
   and private.can_access_venue(((storage.foldername(name))[1])::uuid,((storage.foldername(name))[2])::uuid)
  else false end
);

create policy tavernstack_documents_upload on storage.objects
for insert to authenticated with check (
 bucket_id='tavernstack-documents'
 and case
  when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then private.has_company_role(((storage.foldername(name))[1])::uuid,array['owner','admin','manager'])
   and private.can_access_venue(((storage.foldername(name))[1])::uuid,((storage.foldername(name))[2])::uuid)
  else false end
);

create policy tavernstack_documents_update on storage.objects
for update to authenticated
using (
 bucket_id='tavernstack-documents'
 and case
  when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then private.has_company_role(((storage.foldername(name))[1])::uuid,array['owner','admin','manager'])
   and private.can_access_venue(((storage.foldername(name))[1])::uuid,((storage.foldername(name))[2])::uuid)
  else false end
)
with check (
 bucket_id='tavernstack-documents'
 and case
  when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then private.has_company_role(((storage.foldername(name))[1])::uuid,array['owner','admin','manager'])
   and private.can_access_venue(((storage.foldername(name))[1])::uuid,((storage.foldername(name))[2])::uuid)
  else false end
);

create policy tavernstack_documents_delete on storage.objects
for delete to authenticated using (
 bucket_id='tavernstack-documents'
 and case
  when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then private.has_company_role(((storage.foldername(name))[1])::uuid,array['owner','admin','manager'])
   and private.can_access_venue(((storage.foldername(name))[1])::uuid,((storage.foldername(name))[2])::uuid)
  else false end
);
