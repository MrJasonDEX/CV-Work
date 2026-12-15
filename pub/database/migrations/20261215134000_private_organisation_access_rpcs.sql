CREATE OR REPLACE FUNCTION private.accept_invitation_core(p_token_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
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
CREATE OR REPLACE FUNCTION private.consume_join_code_core(p_code_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_user uuid:=(SELECT auth.uid()); v_code public.join_codes%ROWTYPE; v_request uuid;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_code_hash IS NULL OR length(p_code_hash)<40 THEN RAISE EXCEPTION 'Invalid join code'; END IF;
 SELECT * INTO v_code FROM public.join_codes WHERE code_hash=p_code_hash FOR UPDATE;
 IF NOT FOUND OR v_code.revoked_at IS NOT NULL OR v_code.expires_at<=pg_catalog.now() OR v_code.uses_count>=v_code.max_uses THEN RAISE EXCEPTION 'Join code is invalid or expired'; END IF;
 IF EXISTS(SELECT 1 FROM public.workspace_members WHERE workspace_id=v_code.workspace_id AND user_id=v_user) THEN RETURN jsonb_build_object('status','already_member','workspace_id',v_code.workspace_id); END IF;
 IF EXISTS(SELECT 1 FROM public.join_requests WHERE join_code_id=v_code.id AND user_id=v_user AND status='pending') THEN
  SELECT id INTO v_request FROM public.join_requests WHERE join_code_id=v_code.id AND user_id=v_user AND status='pending';
  RETURN jsonb_build_object('status','pending','request_id',v_request);
 END IF;
 UPDATE public.join_codes SET uses_count=uses_count+1 WHERE id=v_code.id;
 IF v_code.approval_required THEN
  INSERT INTO public.join_requests(join_code_id,organisation_id,workspace_id,user_id,requested_role) VALUES(v_code.id,v_code.organisation_id,v_code.workspace_id,v_user,'staff')
  ON CONFLICT(join_code_id,user_id) DO UPDATE SET status='pending',reviewed_by=NULL,reviewed_at=NULL,review_note=NULL RETURNING id INTO v_request;
  INSERT INTO public.organisation_audit_log(organisation_id,actor_user_id,action,entity_type,entity_id,details) VALUES(v_code.organisation_id,v_user,'join_request_created','join_request',v_request,jsonb_build_object('workspace_id',v_code.workspace_id));
  RETURN jsonb_build_object('status','pending','request_id',v_request);
 END IF;
 INSERT INTO public.workspace_members(workspace_id,user_id,role) VALUES(v_code.workspace_id,v_user,'staff');
 INSERT INTO public.organisation_audit_log(organisation_id,actor_user_id,action,entity_type,entity_id,details) VALUES(v_code.organisation_id,v_user,'staff_joined_by_code','workspace',v_code.workspace_id,jsonb_build_object('join_code_id',v_code.id));
 RETURN jsonb_build_object('status','joined','workspace_id',v_code.workspace_id);
END;
$fn$;
CREATE OR REPLACE FUNCTION private.review_join_request_core(p_request_id uuid,p_approve boolean,p_note text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v_user uuid:=(SELECT auth.uid()); v_req public.join_requests%ROWTYPE;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 SELECT * INTO v_req FROM public.join_requests WHERE id=p_request_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Join request not found'; END IF;
 IF NOT private.has_organisation_role(v_req.organisation_id,ARRAY['owner','admin']) THEN RAISE EXCEPTION 'Organisation owner or admin access required'; END IF;
 IF v_req.status<>'pending' THEN
  IF (p_approve AND v_req.status='approved') OR (NOT p_approve AND v_req.status='rejected') THEN RETURN jsonb_build_object('status',v_req.status,'workspace_id',v_req.workspace_id); END IF;
  RAISE EXCEPTION 'Join request has already been reviewed';
 END IF;
 IF p_approve THEN INSERT INTO public.workspace_members(workspace_id,user_id,role) VALUES(v_req.workspace_id,v_req.user_id,'staff') ON CONFLICT(workspace_id,user_id) DO NOTHING; END IF;
 UPDATE public.join_requests SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,reviewed_by=v_user,reviewed_at=pg_catalog.now(),review_note=nullif(pg_catalog.btrim(p_note),'') WHERE id=p_request_id;
 INSERT INTO public.organisation_audit_log(organisation_id,actor_user_id,action,entity_type,entity_id,details) VALUES(v_req.organisation_id,v_user,CASE WHEN p_approve THEN 'join_request_approved' ELSE 'join_request_rejected' END,'join_request',p_request_id,jsonb_build_object('workspace_id',v_req.workspace_id,'user_id',v_req.user_id));
 RETURN jsonb_build_object('status',CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,'workspace_id',v_req.workspace_id);
END;
$fn$;
CREATE OR REPLACE FUNCTION public.accept_invitation(p_token_hash text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.accept_invitation_core(p_token_hash); $fn$;
CREATE OR REPLACE FUNCTION public.consume_join_code(p_code_hash text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.consume_join_code_core(p_code_hash); $fn$;
CREATE OR REPLACE FUNCTION public.review_join_request(p_request_id uuid,p_approve boolean,p_note text DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.review_join_request_core(p_request_id,p_approve,p_note); $fn$;
REVOKE ALL ON FUNCTION private.accept_invitation_core(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.consume_join_code_core(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.review_join_request_core(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.accept_invitation_core(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.consume_join_code_core(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.review_join_request_core(uuid,boolean,text) TO authenticated;
REVOKE ALL ON FUNCTION public.accept_invitation(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.consume_join_code(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.review_join_request(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.accept_invitation(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.consume_join_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_join_request(uuid,boolean,text) TO authenticated;
CREATE INDEX IF NOT EXISTS join_codes_organisation_id_idx ON public.join_codes(organisation_id);
