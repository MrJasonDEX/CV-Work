-- Optional authenticated sensor API: store only token hashes and return a one-time token to venue managers.
create table if not exists public.cellar_sensor_tokens (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 sensor_name text not null,
 area text not null,
 token_hash text not null unique,
 min_temp_c numeric not null default 0,
 max_temp_c numeric not null default 5,
 active boolean not null default true,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 last_used_at timestamptz,
 check(min_temp_c<max_temp_c)
);
create index if not exists cellar_sensor_tokens_scope_idx on public.cellar_sensor_tokens(workspace_id,venue_id,active);
alter table public.cellar_sensor_tokens enable row level security;
revoke all on public.cellar_sensor_tokens from anon,authenticated;
grant select,update on public.cellar_sensor_tokens to authenticated;
drop policy if exists cellar_sensor_tokens_manager on public.cellar_sensor_tokens;
create policy cellar_sensor_tokens_manager on public.cellar_sensor_tokens for all to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));
create unique index if not exists cellar_sensor_tokens_workspace_venue_id_uidx on public.cellar_sensor_tokens(workspace_id,venue_id,id);
do $$ begin
 if not exists(select 1 from pg_constraint where conname='cellar_sensor_tokens_venue_scope_fkey') then
  alter table public.cellar_sensor_tokens add constraint cellar_sensor_tokens_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade;
 end if;
end $$;
drop trigger if exists aaa_workspace_subscription_guard on public.cellar_sensor_tokens;
create trigger aaa_workspace_subscription_guard before insert or update or delete on public.cellar_sensor_tokens for each row execute function private.enforce_workspace_subscription_write();
drop trigger if exists ts_plan_feature_guard on public.cellar_sensor_tokens;
create trigger ts_plan_feature_guard before insert or update or delete on public.cellar_sensor_tokens for each row execute function private.enforce_workspace_feature_write('cellar');

create or replace function public.create_cellar_sensor_token(p_venue_id uuid,p_sensor_name text,p_area text,p_min_temp_c numeric default 0,p_max_temp_c numeric default 5)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_workspace uuid;v_token text;v_id uuid;v_name text;v_area text;
begin
 if auth.uid() is null then raise exception 'Sign in to create a sensor token'; end if;
 select workspace_id into v_workspace from public.venues where id=p_venue_id and active=true;
 if v_workspace is null or not private.has_role(v_workspace,array['owner','manager']::text[]) then raise exception 'Manager access required for sensor setup'; end if;
 if not private.workspace_feature_enabled(v_workspace,'cellar') then raise exception 'Cellar tracking is not included in this workspace plan'; end if;
 v_name:=nullif(trim(coalesce(p_sensor_name,'')),'');v_area:=nullif(trim(coalesce(p_area,'')),'');
 if v_name is null or v_area is null then raise exception 'Sensor name and area are required'; end if;
 if p_min_temp_c>=p_max_temp_c then raise exception 'Minimum temperature must be lower than maximum'; end if;
 v_token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into public.cellar_sensor_tokens(workspace_id,venue_id,sensor_name,area,token_hash,min_temp_c,max_temp_c,created_by)
 values(v_workspace,p_venue_id,v_name,v_area,encode(extensions.digest(convert_to(v_token,'UTF8'),'sha256'),'hex'),p_min_temp_c,p_max_temp_c,auth.uid()) returning id into v_id;
 return jsonb_build_object('id',v_id,'token',v_token,'sensor_name',v_name,'area',v_area,'min_temp_c',p_min_temp_c,'max_temp_c',p_max_temp_c);
end;
$$;
revoke all on function public.create_cellar_sensor_token(uuid,text,text,numeric,numeric) from public,anon;
grant execute on function public.create_cellar_sensor_token(uuid,text,text,numeric,numeric) to authenticated;
