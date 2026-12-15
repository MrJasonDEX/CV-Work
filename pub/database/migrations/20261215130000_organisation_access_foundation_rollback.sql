-- Manual rollback only. This removes the organisation layer and clears workspace links.
-- Do not run after creating customer organisations or memberships without exporting them first.
DROP POLICY IF EXISTS organisation_audit_admin_read ON public.organisation_audit_log;
DROP POLICY IF EXISTS join_requests_self_or_admin_read ON public.join_requests;
DROP POLICY IF EXISTS join_codes_admin_read ON public.join_codes;
DROP POLICY IF EXISTS invitations_admin_read ON public.invitations;
DROP POLICY IF EXISTS organisation_members_scoped_read ON public.organisation_members;
DROP POLICY IF EXISTS organisations_owner_update ON public.organisations;
DROP POLICY IF EXISTS organisations_member_read ON public.organisations;
ALTER TABLE public.organisation_audit_log DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.join_requests DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.join_codes DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.organisation_members DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.organisations DISABLE ROW LEVEL SECURITY;
DROP TABLE public.organisation_audit_log;
DROP TABLE public.join_requests;
DROP TABLE public.join_codes;
DROP TABLE public.invitations;
DROP TABLE public.organisation_members;
ALTER TABLE public.workspaces DROP COLUMN organisation_id;
DROP TABLE public.organisations;
DROP FUNCTION private.has_organisation_role(uuid,text[]);
DROP FUNCTION private.is_organisation_member(uuid);
