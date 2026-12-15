CREATE TABLE public.platform_admins (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 role text NOT NULL DEFAULT 'platform_admin' CHECK(role='platform_admin'),
 created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.platform_admins(user_id) SELECT owner_user_id FROM public.organisations ORDER BY created_at LIMIT 1 ON CONFLICT(user_id) DO NOTHING;
CREATE TABLE public.platform_invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text NOT NULL,
 organisation_name text NOT NULL CHECK(length(btrim(organisation_name)) BETWEEN 2 AND 120),
 first_workspace_name text NOT NULL CHECK(length(btrim(first_workspace_name)) BETWEEN 2 AND 100),
 token_hash text NOT NULL UNIQUE CHECK(length(token_hash)>=40),
 invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 expires_at timestamptz NOT NULL,
 accepted_at timestamptz,
 accepted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 organisation_id uuid REFERENCES public.organisations(id) ON DELETE SET NULL,
 workspace_id uuid REFERENCES public.workspaces(id) ON DELETE SET NULL,
 revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX platform_invitations_email_idx ON public.platform_invitations(lower(email));
CREATE INDEX platform_invitations_invited_by_idx ON public.platform_invitations(invited_by);
CREATE INDEX platform_invitations_accepted_by_idx ON public.platform_invitations(accepted_by) WHERE accepted_by IS NOT NULL;
CREATE TABLE public.platform_audit_log (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 action text NOT NULL,
 entity_type text NOT NULL,
 entity_id uuid,
 details jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX platform_audit_created_at_idx ON public.platform_audit_log(created_at DESC);
CREATE INDEX platform_audit_actor_idx ON public.platform_audit_log(actor_user_id) WHERE actor_user_id IS NOT NULL;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_admin_self_read ON public.platform_admins FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
GRANT SELECT ON public.platform_admins TO authenticated;
REVOKE ALL ON public.platform_admins FROM anon;
REVOKE ALL ON public.platform_invitations,public.platform_audit_log FROM anon,authenticated;
CREATE OR REPLACE FUNCTION private.accept_platform_invitation_core(p_token_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_user uuid:=(SELECT auth.uid()); v_email text; v_inv public.platform_invitations%ROWTYPE; v_org_id uuid; v_workspace_id uuid;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_token_hash IS NULL OR length(p_token_hash)<40 THEN RAISE EXCEPTION 'Invalid owner invitation'; END IF;
 SELECT lower(email) INTO v_email FROM auth.users WHERE id=v_user AND email_confirmed_at IS NOT NULL;
 IF v_email IS NULL THEN RAISE EXCEPTION 'Verified account email required'; END IF;
 SELECT * INTO v_inv FROM public.platform_invitations WHERE token_hash=p_token_hash FOR UPDATE;
 IF NOT FOUND OR lower(v_inv.email)<>v_email THEN RAISE EXCEPTION 'Owner invitation not found for this account'; END IF;
 IF v_inv.accepted_at IS NOT NULL THEN
  IF v_inv.accepted_by=v_user THEN RETURN jsonb_build_object('status','already_accepted','organisation_id',v_inv.organisation_id,'workspace_id',v_inv.workspace_id); END IF;
  RAISE EXCEPTION 'Owner invitation has already been used';
 END IF;
 IF v_inv.revoked_at IS NOT NULL OR v_inv.expires_at<=pg_catalog.now() THEN RAISE EXCEPTION 'Owner invitation has expired or been revoked'; END IF;
 INSERT INTO public.organisations(name,owner_user_id) VALUES(v_inv.organisation_name,v_user) RETURNING id INTO v_org_id;
 INSERT INTO public.organisation_members(organisation_id,user_id,role,status) VALUES(v_org_id,v_user,'owner','active');
 INSERT INTO public.workspaces(name,organisation_id) VALUES(v_inv.first_workspace_name,v_org_id) RETURNING id INTO v_workspace_id;
 INSERT INTO public.workspace_members(workspace_id,user_id,role,email) VALUES(v_workspace_id,v_user,'owner',v_email);
 UPDATE public.platform_invitations SET accepted_at=pg_catalog.now(),accepted_by=v_user,organisation_id=v_org_id,workspace_id=v_workspace_id WHERE id=v_inv.id;
 INSERT INTO public.organisation_audit_log(organisation_id,actor_user_id,action,entity_type,entity_id,details)
 VALUES(v_org_id,v_user,'organisation_created','organisation',v_org_id,jsonb_build_object('workspace_id',v_workspace_id,'source','platform_invitation'));
 INSERT INTO public.platform_audit_log(actor_user_id,action,entity_type,entity_id,details)
 VALUES(v_user,'customer_organisation_created','platform_invitation',v_inv.id,jsonb_build_object('organisation_id',v_org_id,'workspace_id',v_workspace_id));
 RETURN jsonb_build_object('status','accepted','organisation_id',v_org_id,'workspace_id',v_workspace_id);
END;
$fn$;
REVOKE ALL ON FUNCTION private.accept_platform_invitation_core(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.accept_platform_invitation_core(text) TO authenticated;
CREATE OR REPLACE FUNCTION public.accept_platform_invitation(p_token_hash text)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $fn$ SELECT private.accept_platform_invitation_core(p_token_hash); $fn$;
REVOKE ALL ON FUNCTION public.accept_platform_invitation(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.accept_platform_invitation(text) TO authenticated;
