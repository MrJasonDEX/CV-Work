-- TavernStack multi-tenant foundation (applied to project nrueqeftisjayvfdnqgo).
create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text, email text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.companies (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(trim(name)) between 2 and 120),
 lifecycle_status text not null default 'trial' check(lifecycle_status in ('trial','active','paused','cancelled')),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.venues (
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade,
 name text not null check(char_length(trim(name)) between 2 and 120), address text,
 timezone text not null default 'Europe/London', status text not null default 'active' check(status in ('active','inactive')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(company_id,id), unique(company_id,name)
);
create table public.company_memberships (
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('owner','admin','manager','staff')),
 status text not null default 'active' check(status in ('active','suspended')),
 joined_at timestamptz not null default now(), created_at timestamptz not null default now(), unique(company_id,user_id)
);
create table public.venue_memberships (
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade,
 venue_id uuid not null, user_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(),
 unique(venue_id,user_id),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 foreign key(company_id,user_id) references public.company_memberships(company_id,user_id) on delete cascade
);
create table public.company_invitations (
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade,
 email text not null, role text not null check(role in ('admin','manager','staff')),
 token_hash text not null unique, invited_by uuid not null references auth.users(id),
 expires_at timestamptz not null default(now()+interval '7 days'), accepted_at timestamptz, created_at timestamptz not null default now()
);
create index company_memberships_user_idx on public.company_memberships(user_id,status);
create index venues_company_idx on public.venues(company_id,status);
create index venue_memberships_user_idx on public.venue_memberships(user_id,company_id);
create index company_invitations_company_idx on public.company_invitations(company_id,created_at desc);

create or replace function private.is_company_member(target_company uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.company_memberships cm where cm.company_id=target_company and cm.user_id=(select auth.uid()) and cm.status='active');
$$;
create or replace function private.has_company_role(target_company uuid, allowed_roles text[]) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.company_memberships cm where cm.company_id=target_company and cm.user_id=(select auth.uid()) and cm.status='active' and cm.role=any(allowed_roles));
$$;
create or replace function private.can_access_venue(target_company uuid,target_venue uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.company_memberships cm where cm.company_id=target_company and cm.user_id=(select auth.uid()) and cm.status='active'
 and (cm.role in ('owner','admin') or exists(select 1 from public.venue_memberships vm where vm.company_id=target_company and vm.venue_id=target_venue and vm.user_id=cm.user_id)));
$$;
revoke all on function private.is_company_member(uuid) from public;
revoke all on function private.has_company_role(uuid,text[]) from public;
revoke all on function private.can_access_venue(uuid,uuid) from public;
grant execute on function private.is_company_member(uuid) to authenticated;
grant execute on function private.has_company_role(uuid,text[]) to authenticated;
grant execute on function private.can_access_venue(uuid,uuid) to authenticated;

create or replace function public.handle_new_auth_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name,email) values(new.id,nullif(trim(coalesce(new.raw_user_meta_data->>'full_name','')),''),new.email)
 on conflict(id) do update set email=excluded.email;
 return new;
end; $$;
revoke all on function public.handle_new_auth_user() from public,anon,authenticated;
drop trigger if exists on_auth_user_created_tavernstack on auth.users;
create trigger on_auth_user_created_tavernstack after insert on auth.users for each row execute function public.handle_new_auth_user();

create or replace function public.create_company_with_venue(p_company_name text,p_venue_name text,p_address text default null)
returns table(company_id uuid,venue_id uuid) language plpgsql security definer set search_path='' as $$
declare v_company_id uuid; v_venue_id uuid; v_user_id uuid:=auth.uid();
begin
 if v_user_id is null then raise exception 'You must be signed in to create a workspace.'; end if;
 if char_length(trim(coalesce(p_company_name,'')))<2 or char_length(trim(p_company_name))>120 then raise exception 'Enter a company name between 2 and 120 characters.'; end if;
 if char_length(trim(coalesce(p_venue_name,'')))<2 or char_length(trim(p_venue_name))>120 then raise exception 'Enter a venue name between 2 and 120 characters.'; end if;
 insert into public.companies(name,created_by) values(trim(p_company_name),v_user_id) returning id into v_company_id;
 insert into public.company_memberships(company_id,user_id,role) values(v_company_id,v_user_id,'owner');
 insert into public.venues(company_id,name,address) values(v_company_id,trim(p_venue_name),nullif(trim(coalesce(p_address,'')),'')) returning id into v_venue_id;
 insert into public.venue_memberships(company_id,venue_id,user_id) values(v_company_id,v_venue_id,v_user_id);
 return query select v_company_id,v_venue_id;
end; $$;
revoke all on function public.create_company_with_venue(text,text,text) from public,anon;
grant execute on function public.create_company_with_venue(text,text,text) to authenticated;

alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.venues enable row level security;
alter table public.company_memberships enable row level security;
alter table public.venue_memberships enable row level security;
alter table public.company_invitations enable row level security;
grant select,insert,update on public.profiles to authenticated;
grant select on public.companies to authenticated;
grant select,insert,update on public.venues to authenticated;
grant select on public.company_memberships to authenticated;
grant select on public.venue_memberships to authenticated;
grant select,insert,update,delete on public.company_invitations to authenticated;

create policy "Users can view own profile" on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy "Users can update own profile" on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy "Members can view their companies" on public.companies for select to authenticated using(private.is_company_member(id));
create policy "Company managers can add venues" on public.venues for insert to authenticated with check(private.has_company_role(company_id,array['owner','admin','manager']));
create policy "Users can view assigned venues" on public.venues for select to authenticated using(private.can_access_venue(company_id,id));
create policy "Company managers can update venues" on public.venues for update to authenticated using(private.has_company_role(company_id,array['owner','admin','manager'])) with check(private.has_company_role(company_id,array['owner','admin','manager']));
create policy "Members can view company membership" on public.company_memberships for select to authenticated using(private.is_company_member(company_id));
create policy "Members can view venue assignments" on public.venue_memberships for select to authenticated using(private.is_company_member(company_id));
create policy "Managers can view invitations" on public.company_invitations for select to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']));
create policy "Managers can create invitations" on public.company_invitations for insert to authenticated with check(private.has_company_role(company_id,array['owner','admin','manager']) and invited_by=(select auth.uid()));
create policy "Managers can update invitations" on public.company_invitations for update to authenticated using(private.has_company_role(company_id,array['owner','admin','manager'])) with check(private.has_company_role(company_id,array['owner','admin','manager']));
create policy "Managers can delete invitations" on public.company_invitations for delete to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']));

comment on table public.companies is 'Customer organisations using TavernStack; lifecycle is controlled by platform operations.';
comment on table public.venues is 'Individual pubs or venues belonging to a customer company.';
comment on table public.company_memberships is 'Company-level roles and membership status.';
comment on table public.venue_memberships is 'Venue assignments for managers and staff.';
comment on table public.company_invitations is 'Hashed, expiring invitations to join a company.';
