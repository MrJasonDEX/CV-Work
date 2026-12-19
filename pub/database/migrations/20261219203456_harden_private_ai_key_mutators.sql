-- Remove default PUBLIC execution from privileged AI Vault mutation helpers.
-- Only authenticated users may call the wrappers after workspace-role checks.
revoke all on function private.set_workspace_ai_key(uuid,text,text) from public, anon, authenticated;
grant execute on function private.set_workspace_ai_key(uuid,text,text) to authenticated;
revoke all on function private.delete_workspace_ai_key(uuid,text) from public, anon, authenticated;
grant execute on function private.delete_workspace_ai_key(uuid,text) to authenticated;
revoke usage on schema private from public, anon;
grant usage on schema private to authenticated, service_role;
