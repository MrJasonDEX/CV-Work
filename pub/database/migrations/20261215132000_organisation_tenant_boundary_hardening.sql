ALTER TABLE public.workspaces ADD CONSTRAINT workspaces_id_organisation_unique UNIQUE(id,organisation_id);
ALTER TABLE public.invitations ADD CONSTRAINT invitations_workspace_organisation_fk FOREIGN KEY(workspace_id,organisation_id) REFERENCES public.workspaces(id,organisation_id) ON DELETE CASCADE;
ALTER TABLE public.join_codes ADD CONSTRAINT join_codes_id_org_workspace_unique UNIQUE(id,organisation_id,workspace_id), ADD CONSTRAINT join_codes_workspace_organisation_fk FOREIGN KEY(workspace_id,organisation_id) REFERENCES public.workspaces(id,organisation_id) ON DELETE CASCADE;
ALTER TABLE public.join_requests ADD CONSTRAINT join_requests_workspace_organisation_fk FOREIGN KEY(workspace_id,organisation_id) REFERENCES public.workspaces(id,organisation_id) ON DELETE CASCADE, ADD CONSTRAINT join_requests_code_org_workspace_fk FOREIGN KEY(join_code_id,organisation_id,workspace_id) REFERENCES public.join_codes(id,organisation_id,workspace_id) ON DELETE CASCADE;
CREATE OR REPLACE FUNCTION private.guard_organisation_update() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
BEGIN
 IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id OR NEW.status IS DISTINCT FROM OLD.status THEN RAISE EXCEPTION 'Organisation ownership and status are controlled by the platform'; END IF;
 NEW.updated_at:=pg_catalog.now(); RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS guard_organisation_update ON public.organisations;
CREATE TRIGGER guard_organisation_update BEFORE UPDATE ON public.organisations FOR EACH ROW EXECUTE FUNCTION private.guard_organisation_update();
CREATE OR REPLACE FUNCTION private.guard_workspace_organisation() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
BEGIN
 IF NEW.organisation_id IS DISTINCT FROM OLD.organisation_id THEN RAISE EXCEPTION 'A venue cannot be moved between organisations'; END IF;
 RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS guard_workspace_organisation ON public.workspaces;
CREATE TRIGGER guard_workspace_organisation BEFORE UPDATE OF organisation_id ON public.workspaces FOR EACH ROW EXECUTE FUNCTION private.guard_workspace_organisation();
REVOKE UPDATE ON public.organisations FROM authenticated;
GRANT UPDATE(name,updated_at) ON public.organisations TO authenticated;
REVOKE SELECT ON public.invitations,public.join_codes,public.join_requests,public.organisation_audit_log FROM authenticated;
REVOKE ALL ON public.invitations,public.join_codes,public.join_requests,public.organisation_audit_log FROM anon;
CREATE OR REPLACE FUNCTION public.accept_invitation(p_token_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_user uuid:=(SELECT auth.uid()); v_email text; v_inv public.invitations%ROWTYPE;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_token_hash IS NULL OR length(p_token_hash)<40 THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
 SELECT lower(email) INTO v_email FROM auth.users WHERE id=v_user AND email_confirmed_at IS NOT NULL;
 IF v_email IS NULL THEN RAISE EXCEPTION 'Verified account email required'; END IF;
 SELECT * INTO v_inv FROM public.invitations WHERE token_hash=p_token_hash FOR UPDATE;
 IF NOT FOUND OR lower(v_inv.email)<>v_email THEN RAISE EXCEPTION 'Invitation not found for this account'; END IF;
 IF v_inv.accepted_at IS NOT NULL THEN
  IF v_inv.accepted_by=v_user THEN RETURN jsonb_build_object('status','already_accepted','workspace_id',v_inv.workspace_id); END IF;
  RAISE EXCEPTION 'Invitation has already been used';
 END IF;
 IF v_inv.revoked_at IS NOT NULL OR v_inv.expires_at<=pg_catalog.now() THEN RAISE EXCEPTION 'Invitation has expired or been revoked'; END IF;
 IF v_inv.workspace_id IS NOT NULL THEN INSERT INTO public.workspace_members(workspace_id,user_id,role,email) VALUES(v_inv.workspace_id,v_user,v_inv.role,v_email) ON CONFLICT(workspace_id,user_id) DO NOTHING; END IF;
 IF v_inv.role='admin' THEN INSERT INTO public.organisation_members(organisation_id,user_id,role,status) VALUES(v_inv.organisation_id,v_user,'admin','active') ON CONFLICT(organisation_id,user_id) DO UPDATE SET status='active'; END IF;
 UPDATE public.invitations SET accepted_at=pg_catalog.now(),accepted_by=v_user WHERE id=v_inv.id;
 INSERT INTO public.organisation_audit_log(organisation_id,actor_user_id,action,entity_type,entity_id,details) VALUES(v_inv.organisation_id,v_user,'invitation_accepted','invitation',v_inv.id,jsonb_build_object('workspace_id',v_inv.workspace_id,'role',v_inv.role));
 RETURN jsonb_build_object('status','accepted','workspace_id',v_inv.workspace_id);
END;
$fn$;
