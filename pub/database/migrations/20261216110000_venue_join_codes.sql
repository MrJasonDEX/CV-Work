create table if not exists public.venue_join_codes (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 code text not null unique,
 role text not null default 'staff' check (role in ('staff','manager')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now() + interval '7 days'),
 max_uses integer not null default 10 check (max_uses between 1 and 500),
 uses integer not null default 0 check (uses >= 0),
 active boolean not null default true
);
create index if not exists venue_join_codes_workspace_idx on public.venue_join_codes(workspace_id, venue_id, created_at desc);
alter table public.venue_join_codes enable row level security;
revoke all on public.venue_join_codes from anon, authenticated;
grant select on public.venue_join_codes to authenticated;
drop policy if exists venue_join_codes_managers_read on public.venue_join_codes;
create policy venue_join_codes_managers_read on public.venue_join_codes for select to authenticated using (private.has_role(workspace_id, array['owner','manager']::text[]));

create or replace function private.create_venue_join_code(p_venue_id uuid, p_role text default 'staff', p_expires_days integer default 7, p_max_uses integer default 10)
returns text language plpgsql security definer set search_path=''
as $$
declare v_workspace uuid; v_role text; v_code text;
begin
 if auth.uid() is null then raise exception 'Sign in before creating an invite'; end if;
 if p_role not in ('staff','manager') then raise exception 'Choose staff or manager access'; end if;
 select v.workspace_id into v_workspace from public.venues v where v.id=p_venue_id and v.active=true;
 if v_workspace is null then raise exception 'Venue not found'; end if;
 select wm.role into v_role from public.workspace_members wm where wm.workspace_id=v_workspace and wm.user_id=auth.uid();
 if v_role is null or v_role not in ('owner','manager') then raise exception 'Only owners and managers can create venue invites'; end if;
 if p_role='manager' and v_role<>'owner' then raise exception 'Only the owner can invite managers'; end if;
 v_code := upper(encode(extensions.gen_random_bytes(6),'hex'));
 insert into public.venue_join_codes(workspace_id,venue_id,code,role,created_by,expires_at,max_uses)
 values(v_workspace,p_venue_id,v_code,p_role,auth.uid(),now()+make_interval(days=>greatest(1,least(coalesce(p_expires_days,7),30))),greatest(1,least(coalesce(p_max_uses,10),500)));
 return v_code;
end;
$$;
revoke all on function private.create_venue_join_code(uuid,text,integer,integer) from public, anon;
grant execute on function private.create_venue_join_code(uuid,text,integer,integer) to authenticated;
create or replace function public.create_venue_join_code(p_venue_id uuid, p_role text default 'staff', p_expires_days integer default 7, p_max_uses integer default 10)
returns text language sql security invoker set search_path=''
as $$ select private.create_venue_join_code(p_venue_id,p_role,p_expires_days,p_max_uses) $$;
revoke all on function public.create_venue_join_code(uuid,text,integer,integer) from public, anon;
grant execute on function public.create_venue_join_code(uuid,text,integer,integer) to authenticated;

create or replace function private.join_venue_with_code(p_code text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_invite public.venue_join_codes%rowtype; v_email text;
begin
 if auth.uid() is null then raise exception 'Sign in or create an account before joining a venue'; end if;
 if nullif(trim(p_code),'') is null then raise exception 'Enter your venue code'; end if;
 if exists(select 1 from public.workspace_members wm where wm.user_id=auth.uid()) then raise exception 'This account already belongs to a workspace. Sign in with the account you want to use.'; end if;
 select * into v_invite from public.venue_join_codes where code=upper(regexp_replace(trim(p_code),'[^A-Za-z0-9]','','g')) for update;
 if not found or not v_invite.active or v_invite.expires_at<=now() or v_invite.uses>=v_invite.max_uses then raise exception 'That venue code is invalid, expired or has reached its use limit'; end if;
 select u.email into v_email from auth.users u where u.id=auth.uid();
 insert into public.workspace_members(workspace_id,user_id,role,email) values(v_invite.workspace_id,auth.uid(),v_invite.role,v_email);
 update public.venue_join_codes set uses=uses+1,active=(uses+1<max_uses) where id=v_invite.id;
 return jsonb_build_object('workspace_id',v_invite.workspace_id,'venue_id',v_invite.venue_id,'role',v_invite.role);
end;
$$;
revoke all on function private.join_venue_with_code(text) from public, anon;
grant execute on function private.join_venue_with_code(text) to authenticated;
create or replace function public.join_venue_with_code(p_code text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.join_venue_with_code(p_code) $$;
revoke all on function public.join_venue_with_code(text) from public, anon;
grant execute on function public.join_venue_with_code(text) to authenticated;
