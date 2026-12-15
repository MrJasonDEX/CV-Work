-- 001: role-aware workspace helpers. These functions read current membership,
-- never JWT user_metadata, and are safe for use in RLS expressions.
CREATE OR REPLACE FUNCTION private.is_workspace_member(p_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.workspace_members AS wm
       WHERE wm.workspace_id = p_workspace_id
         AND wm.user_id = (SELECT auth.uid())
     );
$function$;

CREATE OR REPLACE FUNCTION private.has_workspace_role(p_workspace_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND coalesce(cardinality(p_roles), 0) > 0
     AND EXISTS (
       SELECT 1
       FROM public.workspace_members AS wm
       WHERE wm.workspace_id = p_workspace_id
         AND wm.user_id = (SELECT auth.uid())
         AND wm.role = ANY (p_roles)
     );
$function$;

REVOKE ALL ON FUNCTION private.is_workspace_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_workspace_role(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_workspace_role(uuid, text[]) TO authenticated;
