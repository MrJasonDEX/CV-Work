-- BAR STOCK AI organisation and controlled venue-join foundation.
-- Existing workspace IDs and operational rows are deliberately preserved.
CREATE TABLE public.organisations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 120),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.workspaces ADD COLUMN organisation_id uuid REFERENCES public.organisations(id) ON DELETE RESTRICT;
WITH owners AS (
  SELECT w.id AS workspace_id,w.name,wm.user_id AS owner_user_id
  FROM public.workspaces w JOIN public.workspace_members wm ON wm.workspace_id=w.id AND wm.role='owner'
), created AS (
  INSERT INTO public.organisations(name,owner_user_id) SELECT name,owner_user_id FROM owners
  RETURNING id,owner_user_id,name
)
UPDATE public.workspaces w SET organisation_id=o.id
FROM created o JOIN owners src ON src.owner_user_id=o.owner_user_id AND src.name=o.name
WHERE w.id=src.workspace_id;
DO $backfill$ BEGIN
 IF EXISTS(SELECT 1 FROM public.workspaces WHERE organisation_id IS NULL) THEN
  RAISE EXCEPTION 'Every existing workspace must have an owner before organisation migration';
 END IF;
END $backfill$;
ALTER TABLE public.workspaces ALTER COLUMN organisation_id SET NOT NULL;
CREATE INDEX workspaces_organisation_id_idx ON public.workspaces(organisation_id);
CREATE TABLE public.organisation_members (
 organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 role text NOT NULL CHECK(role IN ('owner','admin')),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(organisation_id,user_id)
);
INSERT INTO public.organisation_members(organisation_id,user_id,role)
SELECT id,owner_user_id,'owner' FROM public.organisations ON CONFLICT DO NOTHING;
CREATE TABLE public.invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
 workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
 email text NOT NULL, role text NOT NULL DEFAULT 'staff' CHECK(role IN ('admin','manager','staff')),
 token_hash text NOT NULL UNIQUE CHECK(length(token_hash)>=40),
 invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 expires_at timestamptz NOT NULL, accepted_at timestamptz,
 accepted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(workspace_id IS NOT NULL OR role IN ('admin'))
);
CREATE INDEX invitations_org_email_idx ON public.invitations(organisation_id,lower(email));
CREATE INDEX invitations_workspace_idx ON public.invitations(workspace_id) WHERE workspace_id IS NOT NULL;
CREATE TABLE public.join_codes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
 workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
 code_hash text NOT NULL UNIQUE CHECK(length(code_hash)>=40),
 label text NOT NULL DEFAULT 'Staff access',
 approval_required boolean NOT NULL DEFAULT true,
 max_uses integer NOT NULL DEFAULT 25 CHECK(max_uses BETWEEN 1 AND 10000),
 uses_count integer NOT NULL DEFAULT 0 CHECK(uses_count>=0 AND uses_count<=max_uses),
 expires_at timestamptz NOT NULL, created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(expires_at>created_at)
);
CREATE INDEX join_codes_workspace_idx ON public.join_codes(workspace_id);
CREATE TABLE public.join_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 join_code_id uuid NOT NULL REFERENCES public.join_codes(id) ON DELETE CASCADE,
 organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
 workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 requested_role text NOT NULL DEFAULT 'staff' CHECK(requested_role='staff'),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
 reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 reviewed_at timestamptz, review_note text, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(join_code_id,user_id)
);
CREATE INDEX join_requests_org_status_idx ON public.join_requests(organisation_id,status,created_at DESC);
CREATE INDEX join_requests_workspace_idx ON public.join_requests(workspace_id,status);
CREATE TABLE public.organisation_audit_log (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
 actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 action text NOT NULL, entity_type text NOT NULL, entity_id uuid,
 details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX organisation_audit_org_created_idx ON public.organisation_audit_log(organisation_id,created_at DESC);
CREATE OR REPLACE FUNCTION private.is_organisation_member(p_organisation_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$ SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS(
 SELECT 1 FROM public.organisation_members m WHERE m.organisation_id=p_organisation_id
 AND m.user_id=(SELECT auth.uid()) AND m.status='active'); $fn$;
CREATE OR REPLACE FUNCTION private.has_organisation_role(p_organisation_id uuid,p_roles text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$ SELECT (SELECT auth.uid()) IS NOT NULL AND coalesce(cardinality(p_roles),0)>0 AND EXISTS(
 SELECT 1 FROM public.organisation_members m WHERE m.organisation_id=p_organisation_id
 AND m.user_id=(SELECT auth.uid()) AND m.status='active' AND m.role=ANY(p_roles)); $fn$;
REVOKE ALL ON FUNCTION private.is_organisation_member(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.has_organisation_role(uuid,text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.is_organisation_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_organisation_role(uuid,text[]) TO authenticated;
ALTER TABLE public.organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organisation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.join_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organisation_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY organisations_member_read ON public.organisations FOR SELECT TO authenticated USING(private.is_organisation_member(id));
CREATE POLICY organisations_owner_update ON public.organisations FOR UPDATE TO authenticated USING(private.has_organisation_role(id,ARRAY['owner'])) WITH CHECK(private.has_organisation_role(id,ARRAY['owner']));
CREATE POLICY organisation_members_scoped_read ON public.organisation_members FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()) OR private.has_organisation_role(organisation_id,ARRAY['owner','admin']));
CREATE POLICY invitations_admin_read ON public.invitations FOR SELECT TO authenticated USING(private.has_organisation_role(organisation_id,ARRAY['owner','admin']));
CREATE POLICY join_codes_admin_read ON public.join_codes FOR SELECT TO authenticated USING(private.has_organisation_role(organisation_id,ARRAY['owner','admin']));
CREATE POLICY join_requests_self_or_admin_read ON public.join_requests FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()) OR private.has_organisation_role(organisation_id,ARRAY['owner','admin']));
CREATE POLICY organisation_audit_admin_read ON public.organisation_audit_log FOR SELECT TO authenticated USING(private.has_organisation_role(organisation_id,ARRAY['owner','admin']));
GRANT SELECT,UPDATE ON public.organisations TO authenticated;
GRANT SELECT ON public.organisation_members,public.invitations,public.join_codes,public.join_requests,public.organisation_audit_log TO authenticated;
REVOKE INSERT,DELETE ON public.organisations,public.organisation_members,public.invitations,public.join_codes,public.join_requests,public.organisation_audit_log FROM anon,authenticated;
REVOKE ALL ON public.organisations,public.organisation_members,public.invitations,public.join_codes,public.join_requests,public.organisation_audit_log FROM anon;
DO $verify$ BEGIN
 IF EXISTS(SELECT 1 FROM public.workspaces w LEFT JOIN public.organisations o ON o.id=w.organisation_id WHERE o.id IS NULL) THEN RAISE EXCEPTION 'Workspace organisation backfill failed'; END IF;
 IF EXISTS(SELECT 1 FROM public.organisations o WHERE NOT EXISTS(SELECT 1 FROM public.organisation_members m WHERE m.organisation_id=o.id AND m.user_id=o.owner_user_id AND m.role='owner' AND m.status='active')) THEN RAISE EXCEPTION 'Organisation owner membership backfill failed'; END IF;
END $verify$;
