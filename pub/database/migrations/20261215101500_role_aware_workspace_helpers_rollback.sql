-- Rollback 001: remove the role helper functions after dependent policies/functions are rolled back.
REVOKE ALL ON FUNCTION private.is_workspace_member(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.has_workspace_role(uuid, text[]) FROM PUBLIC, anon, authenticated;
DROP FUNCTION IF EXISTS private.has_workspace_role(uuid, text[]);
DROP FUNCTION IF EXISTS private.is_workspace_member(uuid);
