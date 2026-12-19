-- Separate AI settings write policies from membership reads and add a
-- narrow platform-owner-only audit writer for the control centre.
drop policy if exists workspace_ai_settings_manager_write on public.workspace_ai_settings;
drop policy if exists workspace_ai_settings_manager_insert on public.workspace_ai_settings;
drop policy if exists workspace_ai_settings_manager_update on public.workspace_ai_settings;
create policy workspace_ai_settings_manager_insert on public.workspace_ai_settings
for insert to authenticated
with check (private.has_workspace_role(workspace_id,array['owner','admin','manager']));
create policy workspace_ai_settings_manager_update on public.workspace_ai_settings
for update to authenticated
using (private.has_workspace_role(workspace_id,array['owner','admin','manager']))
with check (private.has_workspace_role(workspace_id,array['owner','admin','manager']));

create or replace function private.record_platform_audit(
 p_action text,p_entity_type text,p_entity_id text default null,p_details jsonb default '{}'::jsonb
) returns bigint language plpgsql security definer set search_path=''
as $$
declare v_user_id uuid:=auth.uid(); v_id bigint;
begin
 if v_user_id is null or not exists(select 1 from public.platform_admins pa where pa.user_id=v_user_id and pa.is_active) then
  raise exception 'Platform administrator access required';
 end if;
 if p_action is null or length(trim(p_action)) not between 2 and 100 then raise exception 'Invalid audit action'; end if;
 if p_entity_type is null or length(trim(p_entity_type)) not between 2 and 80 then raise exception 'Invalid audit entity type'; end if;
 insert into public.platform_audit_log(actor_user_id,action,entity_type,entity_id,details)
 values(v_user_id,trim(p_action),trim(p_entity_type),nullif(trim(p_entity_id),''),coalesce(p_details,'{}'::jsonb))
 returning id into v_id;
 return v_id;
end;$$;
revoke all on function private.record_platform_audit(text,text,text,jsonb) from public,anon;
grant execute on function private.record_platform_audit(text,text,text,jsonb) to authenticated;
create or replace function public.record_platform_audit(
 p_action text,p_entity_type text,p_entity_id text default null,p_details jsonb default '{}'::jsonb
) returns bigint language sql security invoker set search_path=''
as $$ select private.record_platform_audit(p_action,p_entity_type,p_entity_id,p_details) $$;
revoke all on function public.record_platform_audit(text,text,text,jsonb) from public,anon;
grant execute on function public.record_platform_audit(text,text,text,jsonb) to authenticated;
