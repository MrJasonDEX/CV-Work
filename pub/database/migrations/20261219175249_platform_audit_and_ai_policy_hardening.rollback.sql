-- Rollback 20261219140000_platform_audit_and_ai_policy_hardening.sql
drop function if exists public.record_platform_audit(text,text,text,jsonb);
drop function if exists private.record_platform_audit(text,text,text,jsonb);
drop policy if exists workspace_ai_settings_manager_insert on public.workspace_ai_settings;
drop policy if exists workspace_ai_settings_manager_update on public.workspace_ai_settings;
create policy workspace_ai_settings_manager_write on public.workspace_ai_settings
for all to authenticated
using (private.has_workspace_role(workspace_id,array['owner','admin','manager']))
with check (private.has_workspace_role(workspace_id,array['owner','admin','manager']));
