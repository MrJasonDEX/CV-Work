create table if not exists public.venue_access_codes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  venue_id uuid not null,
  token_hash text not null unique,
  granted_role text not null check (granted_role in ('manager','staff')),
  max_uses integer not null default 1 check (max_uses between 1 and 500),
  uses_count integer not null default 0 check (uses_count >= 0 and uses_count <= max_uses),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  constraint venue_access_codes_venue_fk foreign key (company_id,venue_id)
    references public.venues(company_id,id) on delete cascade
);
create index if not exists venue_access_codes_company_venue_idx on public.venue_access_codes(company_id,venue_id,created_at desc);
alter table public.venue_access_codes enable row level security;
create policy "Company managers can view venue access codes" on public.venue_access_codes
for select to authenticated using (private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
revoke all on public.venue_access_codes from anon,authenticated;
grant select on public.venue_access_codes to authenticated;

create or replace function private.create_venue_access_code(p_company_id uuid,p_venue_id uuid,p_granted_role text default 'staff',p_max_uses integer default 1,p_expires_in_days integer default 7)
returns text language plpgsql security definer set search_path='' as $function$
declare v_actor_role text; v_venue_status text; v_code text;
begin
 if auth.uid() is null then raise exception 'Sign in to create a venue code.'; end if;
 select role into v_actor_role from public.company_memberships where company_id=p_company_id and user_id=auth.uid() and status='active';
 if coalesce(v_actor_role,'') not in ('owner','admin','manager') then raise exception 'You do not have permission to create venue codes.'; end if;
 if p_granted_role not in ('manager','staff') then raise exception 'Venue codes can only grant manager or staff access.'; end if;
 if v_actor_role='manager' and p_granted_role<>'staff' then raise exception 'Managers can only create staff access codes.'; end if;
 if p_max_uses is null or p_max_uses not between 1 and 500 then raise exception 'Usage limit must be between 1 and 500.'; end if;
 if p_expires_in_days is null or p_expires_in_days not between 1 and 90 then raise exception 'Expiry must be between 1 and 90 days.'; end if;
 select status into v_venue_status from public.venues where id=p_venue_id and company_id=p_company_id;
 if not found or v_venue_status<>'active' then raise exception 'Choose an active venue in your company.'; end if;
 if v_actor_role='manager' and not private.can_access_venue(p_company_id,p_venue_id) then raise exception 'You can only create codes for venues you can access.'; end if;
 v_code := upper(substr(encode(gen_random_bytes(12),'hex'),1,18));
 insert into public.venue_access_codes(company_id,venue_id,token_hash,granted_role,max_uses,expires_at,created_by)
 values(p_company_id,p_venue_id,encode(sha256(convert_to(v_code,'UTF8')),'hex'),p_granted_role,p_max_uses,now()+make_interval(days=>p_expires_in_days),auth.uid());
 return v_code;
end; $function$;

create or replace function private.accept_venue_access_code(p_code text) returns uuid
language plpgsql security definer set search_path='' as $function$
declare v_user_id uuid:=auth.uid(); v_code public.venue_access_codes%rowtype; v_existing_role text;
begin
 if v_user_id is null then raise exception 'Sign in before joining a venue.'; end if;
 if p_code is null or length(btrim(p_code)) not between 8 and 40 then raise exception 'Enter a valid venue code.'; end if;
 select * into v_code from public.venue_access_codes where token_hash=encode(sha256(convert_to(upper(btrim(p_code)),'UTF8')),'hex') for update;
 if not found or v_code.revoked_at is not null or v_code.expires_at<=now() or v_code.uses_count>=v_code.max_uses then raise exception 'That venue code is invalid, expired or has reached its usage limit.'; end if;
 if not exists(select 1 from public.venues where id=v_code.venue_id and company_id=v_code.company_id and status='active') then raise exception 'This venue is no longer accepting new members.'; end if;
 select role into v_existing_role from public.company_memberships where company_id=v_code.company_id and user_id=v_user_id for update;
 if found then
   if exists(select 1 from public.company_memberships where company_id=v_code.company_id and user_id=v_user_id and status<>'active') then raise exception 'Your company access is suspended. Ask an administrator for help.'; end if;
   if v_existing_role in ('owner','admin') then raise exception 'You already have company-wide access to this venue.'; end if;
   if v_existing_role='staff' and v_code.granted_role='manager' then raise exception 'This code cannot upgrade your existing staff role.'; end if;
 else
   insert into public.company_memberships(company_id,user_id,role,status) values(v_code.company_id,v_user_id,v_code.granted_role,'active');
 end if;
 insert into public.venue_memberships(company_id,venue_id,user_id) values(v_code.company_id,v_code.venue_id,v_user_id) on conflict(company_id,venue_id,user_id) do nothing;
 update public.venue_access_codes set uses_count=uses_count+1 where id=v_code.id;
 return v_code.company_id;
end; $function$;

revoke all on function private.create_venue_access_code(uuid,uuid,text,integer,integer) from public,anon,authenticated;
revoke all on function private.accept_venue_access_code(text) from public,anon,authenticated;
grant execute on function private.create_venue_access_code(uuid,uuid,text,integer,integer) to authenticated;
grant execute on function private.accept_venue_access_code(text) to authenticated;
create or replace function public.create_venue_access_code(p_company_id uuid,p_venue_id uuid,p_granted_role text default 'staff',p_max_uses integer default 1,p_expires_in_days integer default 7)
returns text language sql security invoker set search_path='' as $function$ select private.create_venue_access_code(p_company_id,p_venue_id,p_granted_role,p_max_uses,p_expires_in_days); $function$;
create or replace function public.accept_venue_access_code(p_code text) returns uuid
language sql security invoker set search_path='' as $function$ select private.accept_venue_access_code(p_code); $function$;
revoke all on function public.create_venue_access_code(uuid,uuid,text,integer,integer) from public,anon;
revoke all on function public.accept_venue_access_code(text) from public,anon;
grant execute on function public.create_venue_access_code(uuid,uuid,text,integer,integer) to authenticated;
grant execute on function public.accept_venue_access_code(text) to authenticated;
