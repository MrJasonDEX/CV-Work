-- BAR STOCK AI role-security regression suite.
-- Run as the Supabase SQL Editor's postgres role. All fixtures are inside a transaction and rolled back.
BEGIN;

CREATE OR REPLACE FUNCTION pg_temp.assert_true(p_ok boolean,p_label text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',p_label; END IF;
END $$;

CREATE OR REPLACE FUNCTION pg_temp.assert_denied(p_sql text,p_label text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE n bigint := 0;
BEGIN
  BEGIN
    EXECUTE p_sql;
    GET DIAGNOSTICS n = ROW_COUNT;
  EXCEPTION WHEN insufficient_privilege OR check_violation OR foreign_key_violation OR raise_exception THEN
    RETURN;
  END;
  IF n > 0 THEN RAISE EXCEPTION 'FAIL: % unexpectedly succeeded (% rows)',p_label,n; END IF;
END $$;

CREATE OR REPLACE FUNCTION pg_temp.assert_allowed(p_sql text,p_label text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE n bigint := 0;
BEGIN
  EXECUTE p_sql;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n < 1 THEN RAISE EXCEPTION 'FAIL: % affected no rows',p_label; END IF;
END $$;

-- Synthetic users. The trigger requires a short-lived allowlist row created by a trusted Edge Function; user metadata alone is not trusted.
DO $signup_gate_test$
BEGIN
  BEGIN
    INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
    VALUES('10000000-0000-0000-0000-000000000008','authenticated','authenticated','rls-uninvited@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now());
    RAISE EXCEPTION 'FAIL: uninvited public signup unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
  END;
  INSERT INTO public.auth_signup_allowlist(email,invited_by,source,expires_at)
  VALUES('rls-invited@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes');
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES('10000000-0000-0000-0000-000000000008','authenticated','authenticated','rls-invited@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now());
  IF EXISTS(SELECT 1 FROM public.access_requests WHERE user_id='10000000-0000-0000-0000-000000000008') THEN
    RAISE EXCEPTION 'FAIL: invited account created a public access request';
  END IF;
END
$signup_gate_test$;

INSERT INTO public.auth_signup_allowlist(email,invited_by,source,expires_at) VALUES
 ('rls-staff@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes'),
 ('rls-manager@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes'),
 ('rls-admin@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes'),
 ('rls-dual@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes'),
 ('rls-bonly@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes'),
 ('rls-join@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes'),
 ('rls-invite@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes'),
 ('rls-platform-owner@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes'),
 ('rls-platform-outsider@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes'),
 ('rls-org-admin@barstock.invalid','8320f05c-3883-4172-889d-469521bd0250','regression_test',now()+interval '10 minutes');
INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
VALUES
 ('10000000-0000-0000-0000-000000000001','authenticated','authenticated','rls-staff@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now()),
 ('10000000-0000-0000-0000-000000000002','authenticated','authenticated','rls-manager@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now()),
 ('10000000-0000-0000-0000-000000000003','authenticated','authenticated','rls-admin@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now()),
 ('10000000-0000-0000-0000-000000000004','authenticated','authenticated','rls-dual@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now()),
 ('10000000-0000-0000-0000-000000000005','authenticated','authenticated','rls-bonly@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now()),
 ('10000000-0000-0000-0000-000000000006','authenticated','authenticated','rls-join@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now()),
 ('10000000-0000-0000-0000-000000000007','authenticated','authenticated','rls-invite@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now()),
 ('10000000-0000-0000-0000-000000000009','authenticated','authenticated','rls-platform-owner@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now()),
 ('10000000-0000-0000-0000-000000000010','authenticated','authenticated','rls-platform-outsider@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now()),
 ('10000000-0000-0000-0000-000000000011','authenticated','authenticated','rls-org-admin@barstock.invalid','!',now(),'{}'::jsonb,'{"bar_stock_invite":true}'::jsonb,now(),now())
ON CONFLICT(id) DO NOTHING;

INSERT INTO public.organisations(id,name,owner_user_id)
VALUES('dddddddd-dddd-dddd-dddd-dddddddddddd','RLS Test Organisation B','10000000-0000-0000-0000-000000000003')
ON CONFLICT(id) DO NOTHING;
INSERT INTO public.organisation_members(organisation_id,user_id,role)
VALUES('dddddddd-dddd-dddd-dddd-dddddddddddd','10000000-0000-0000-0000-000000000003','owner')
ON CONFLICT(organisation_id,user_id) DO NOTHING;
INSERT INTO public.workspaces(id,name,organisation_id)
VALUES('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','RLS Test Venue B','dddddddd-dddd-dddd-dddd-dddddddddddd')
ON CONFLICT(id) DO NOTHING;
INSERT INTO public.join_codes(id,organisation_id,workspace_id,code_hash,label,approval_required,max_uses,uses_count,expires_at,created_by)
VALUES('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','dddddddd-dddd-dddd-dddd-dddddddddddd','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',repeat('a',64),'Regression approval code',true,10,0,now()+interval '2 days','10000000-0000-0000-0000-000000000003');
INSERT INTO public.invitations(id,organisation_id,workspace_id,email,role,token_hash,invited_by,expires_at)
VALUES('ffffffff-ffff-ffff-ffff-ffffffffffff','dddddddd-dddd-dddd-dddd-dddddddddddd','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','rls-invite@barstock.invalid','staff',repeat('b',64),'10000000-0000-0000-0000-000000000003',now()+interval '2 days');
INSERT INTO public.platform_invitations(id,email,organisation_name,first_workspace_name,token_hash,invited_by,expires_at)
VALUES('11000000-0000-0000-0000-000000000011','rls-platform-owner@barstock.invalid','Regression Platform Customer','Regression First Venue',repeat('c',64),'8320f05c-3883-4172-889d-469521bd0250',now()+interval '2 days');
INSERT INTO public.invitations(id,organisation_id,workspace_id,email,role,token_hash,invited_by,expires_at)
VALUES('11000000-0000-0000-0000-000000000012','dddddddd-dddd-dddd-dddd-dddddddddddd',NULL,'rls-org-admin@barstock.invalid','admin',repeat('d',64),'10000000-0000-0000-0000-000000000003',now()+interval '2 days');
INSERT INTO public.usernames(user_id,username) VALUES('10000000-0000-0000-0000-000000000011','rlsorgadmin');

INSERT INTO public.workspace_members(workspace_id,user_id,role,email) VALUES
 ('c2fc097b-3ef7-4080-9746-e3a525ed7ee5','10000000-0000-0000-0000-000000000001','staff','rls-staff@barstock.invalid'),
 ('c2fc097b-3ef7-4080-9746-e3a525ed7ee5','10000000-0000-0000-0000-000000000002','manager','rls-manager@barstock.invalid'),
 ('c2fc097b-3ef7-4080-9746-e3a525ed7ee5','10000000-0000-0000-0000-000000000003','admin','rls-admin@barstock.invalid'),
 ('c2fc097b-3ef7-4080-9746-e3a525ed7ee5','10000000-0000-0000-0000-000000000004','manager','rls-dual@barstock.invalid'),
 ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','10000000-0000-0000-0000-000000000004','staff','rls-dual@barstock.invalid'),
 ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','10000000-0000-0000-0000-000000000005','staff','rls-bonly@barstock.invalid');

INSERT INTO public.products(id,workspace_id,name,category,stock_unit,active)
VALUES
 ('20000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5','RLS Test Product A','test','unit',true),
 ('20000000-0000-0000-0000-000000000002','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','RLS Test Product B','test','unit',true)
ON CONFLICT(id) DO NOTHING;
INSERT INTO public.stock_levels(product_id,workspace_id,quantity)
VALUES
 ('20000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5',10),
 ('20000000-0000-0000-0000-000000000002','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',10)
ON CONFLICT(product_id) DO NOTHING;

INSERT INTO public.ops_tasks(id,workspace_id,task_key,section,title,shift_type,sort_order,required,active)
VALUES('30000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5','rls_test_task','Testing','RLS test task','day',999,false,true)
ON CONFLICT(id) DO NOTHING;
INSERT INTO public.sales_imports(id,workspace_id,period_start,period_end,imported_by,source_filename,file_fingerprint)
VALUES('f0000000-0000-0000-0000-000000000002','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',current_date-7,current_date,'10000000-0000-0000-0000-000000000004','venue-b.csv','fixture-b')
ON CONFLICT(id) DO NOTHING;

-- Organisation join and invitation paths: pending codes grant no access; approval and email-bound invitation do.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000006',true);
SELECT pg_temp.assert_true((public.consume_join_code(repeat('a',64))->>'status')='pending','join code creates a pending request only');
SELECT pg_temp.assert_denied('SELECT * FROM public.join_codes','authenticated cannot read stored join-code hashes');
SELECT pg_temp.assert_denied('SELECT * FROM public.invitations','authenticated cannot read invitation token hashes');
SELECT pg_temp.assert_denied('SELECT * FROM public.auth_signup_allowlist','authenticated cannot read trusted signup allowlist');
DO $organisation_access_test$
DECLARE v_result jsonb; v_request uuid;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000006',true);
 v_result:=public.consume_join_code(repeat('a',64));
 IF v_result->>'status'<>'pending' THEN RAISE EXCEPTION 'FAIL: join code did not remain pending'; END IF;
 v_request:=(v_result->>'request_id')::uuid;
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
 v_result:=public.review_join_request(v_request,true,'Regression approval');
 IF v_result->>'status'<>'approved' THEN RAISE EXCEPTION 'FAIL: join request was not approved'; END IF;
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000006',true);
 IF NOT EXISTS(SELECT 1 FROM public.workspace_members WHERE workspace_id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' AND user_id=auth.uid() AND role='staff') THEN
  RAISE EXCEPTION 'FAIL: approved join request did not create staff membership';
 END IF;
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000007',true);
 v_result:=public.accept_invitation(repeat('b',64));
 IF v_result->>'status'<>'accepted' THEN RAISE EXCEPTION 'FAIL: valid invitation was not accepted'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.workspace_members WHERE workspace_id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' AND user_id=auth.uid() AND role='staff') THEN
  RAISE EXCEPTION 'FAIL: invitation did not create the intended venue membership';
 END IF;
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000006',true);
 BEGIN
  PERFORM public.accept_invitation(repeat('b',64));
  RAISE EXCEPTION 'FAIL: invitation was accepted by the wrong email';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
 END;
END
$organisation_access_test$;
DO $platform_onboarding_test$
DECLARE v jsonb; v_org uuid; v_workspace uuid;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000009',true);
 v:=public.accept_platform_invitation(repeat('c',64));
 IF v->>'status'<>'accepted' THEN RAISE EXCEPTION 'FAIL: customer owner invitation not accepted'; END IF;
 v_org:=(v->>'organisation_id')::uuid; v_workspace:=(v->>'workspace_id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM public.organisation_members m WHERE m.organisation_id=v_org AND m.user_id=auth.uid() AND m.role='owner') THEN RAISE EXCEPTION 'FAIL: customer organisation owner missing'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.workspace_members wm WHERE wm.workspace_id=v_workspace AND wm.user_id=auth.uid() AND wm.role='owner') THEN RAISE EXCEPTION 'FAIL: customer first venue owner missing'; END IF;
 v:=public.accept_platform_invitation(repeat('c',64));
 IF v->>'status'<>'already_accepted' THEN RAISE EXCEPTION 'FAIL: platform invitation is not idempotent'; END IF;
 IF (SELECT count(*) FROM public.platform_admins)<>0 THEN RAISE EXCEPTION 'FAIL: customer owner inherited platform admin privileges'; END IF;
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000010',true);
 IF (SELECT count(*) FROM public.organisations o WHERE o.id=v_org)<>0 THEN RAISE EXCEPTION 'FAIL: platform customer organisation is visible to another user'; END IF;
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000011',true);
 v:=public.accept_invitation(repeat('d',64));
 IF v->>'status'<>'accepted' THEN RAISE EXCEPTION 'FAIL: organisation-only admin invitation not accepted'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.organisation_members m WHERE m.organisation_id='dddddddd-dddd-dddd-dddd-dddddddddddd' AND m.user_id=auth.uid() AND m.role='admin' AND m.status='active') THEN RAISE EXCEPTION 'FAIL: organisation-only admin membership missing'; END IF;
 IF EXISTS(SELECT 1 FROM public.workspace_members wm WHERE wm.user_id=auth.uid()) THEN RAISE EXCEPTION 'FAIL: organisation-only admin unexpectedly gained venue membership'; END IF;
 BEGIN
  PERFORM * FROM public.platform_invitations;
  RAISE EXCEPTION 'FAIL: platform invitation table was directly readable';
 EXCEPTION WHEN insufficient_privilege THEN
  NULL;
 END;
END
$platform_onboarding_test$;
RESET ROLE;

-- Anonymous must have no Data API access, even where an RLS policy would otherwise hide rows.
SET LOCAL ROLE anon;
SELECT pg_temp.assert_denied('SELECT * FROM public.products LIMIT 1','anon cannot read products');
SELECT pg_temp.assert_denied('INSERT INTO public.products(workspace_id,name,category) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',''anon test'',''test'')','anon cannot insert products');
RESET ROLE;

-- Staff: read venue data and use only controlled stock operations.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
SELECT pg_temp.assert_true((SELECT count(*)=1 FROM public.products WHERE id='20000000-0000-0000-0000-000000000001'),'staff reads own workspace product');
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.products WHERE id='20000000-0000-0000-0000-000000000002'),'staff cannot read another workspace product');
SELECT pg_temp.assert_denied('UPDATE public.products SET name=name WHERE id=''20000000-0000-0000-0000-000000000001''','staff cannot edit products');
SELECT pg_temp.assert_denied('UPDATE public.stock_levels SET quantity=quantity+1 WHERE product_id=''20000000-0000-0000-0000-000000000001''','staff cannot write stock_levels directly');
SELECT pg_temp.assert_denied('INSERT INTO public.stock_movements(workspace_id,product_id,movement_type,quantity_delta,created_by) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',''20000000-0000-0000-0000-000000000001'',''adjustment'',1,auth.uid())','staff cannot write stock_movements directly');
SELECT pg_temp.assert_denied('INSERT INTO public.audit_log(workspace_id,actor_user_id,action) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',auth.uid(),''forged'')','staff cannot insert audit rows directly');
SELECT pg_temp.assert_denied('UPDATE public.audit_log SET action=action WHERE id=(SELECT id FROM public.audit_log LIMIT 1)','staff cannot update audit rows');
SELECT pg_temp.assert_denied('DELETE FROM public.audit_log WHERE id=(SELECT id FROM public.audit_log LIMIT 1)','staff cannot delete audit rows');
SELECT pg_temp.assert_denied('TRUNCATE TABLE public.audit_log','staff cannot truncate audit log');
SELECT pg_temp.assert_denied('UPDATE public.workspace_members SET role=''owner'' WHERE workspace_id=''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'' AND user_id=auth.uid()','staff cannot promote themselves');
SELECT pg_temp.assert_denied('UPDATE public.ops_tasks SET title=title WHERE id=''30000000-0000-0000-0000-000000000001''','staff cannot edit task templates');
SELECT pg_temp.assert_denied('INSERT INTO public.ops_events(workspace_id,title,created_by) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',''forbidden'',auth.uid())','staff cannot create events');
SELECT pg_temp.assert_denied('INSERT INTO public.stock_orders(workspace_id,order_cycle,created_by) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',''Wednesday'',auth.uid())','staff cannot build orders');
SELECT pg_temp.assert_denied('SELECT public.start_stocktake(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'', ''full'', NULL, ''staff forbidden'')','staff cannot start a stocktake');
SELECT pg_temp.assert_denied('INSERT INTO public.stocktakes(workspace_id,type,started_by) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',''full'',auth.uid())','staff cannot insert stocktake rows directly');
SELECT pg_temp.assert_denied('INSERT INTO public.stocktake_counts(stocktake_id,workspace_id,product_id,counted_qty,counted_by,client_id) VALUES(gen_random_uuid(),''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',''20000000-0000-0000-0000-000000000001'',1,auth.uid(),gen_random_uuid())','staff cannot insert stocktake count rows directly');
SELECT pg_temp.assert_denied('INSERT INTO public.storage_areas(workspace_id,name) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',''staff forbidden'')','staff cannot manage storage areas');
SELECT pg_temp.assert_denied('INSERT INTO public.product_pricing(workspace_id,product_id,cost_price,sell_price,sale_units_per_stock_unit,updated_by) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',''20000000-0000-0000-0000-000000000001'',1,2,1,auth.uid())','staff cannot edit product pricing');
SELECT pg_temp.assert_denied('INSERT INTO public.sales_imports(workspace_id,period_start,period_end,imported_by,source_filename,file_fingerprint) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',current_date,current_date,auth.uid(),''staff.csv'',''staff-hash'')','staff cannot import sales');
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.sales_imports WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'staff cannot read sales imports');
SELECT pg_temp.assert_true((SELECT count(*)>=0 FROM public.stocktakes WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'staff can read stocktake sessions');
SELECT pg_temp.assert_true((SELECT count(*)>=0 FROM public.stocktake_counts WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'staff can read stocktake counts');
SELECT pg_temp.assert_true((SELECT count(*)>=0 FROM public.storage_areas WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'staff can read storage areas');
SELECT pg_temp.assert_true((SELECT count(*)>=0 FROM public.product_areas WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'staff can read product area mappings');
SELECT pg_temp.assert_true((SELECT count(*)>=0 FROM public.stock_levels WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'reports can read stock levels');
SELECT pg_temp.assert_true((SELECT count(*)>=0 FROM public.stock_movements WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'reports can read stock movements');
SELECT pg_temp.assert_true((SELECT count(*)>=0 FROM public.stock_orders WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'reports can read orders');
SELECT pg_temp.assert_true((SELECT count(*)>=0 FROM public.ops_events WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'reports can read events');
SELECT pg_temp.assert_true((SELECT count(*)>=0 FROM public.ops_maintenance WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'reports can read maintenance');
SELECT pg_temp.assert_true((SELECT count(*)>=0 FROM public.ops_handover_notes WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'reports can read handovers');
SELECT pg_temp.assert_denied('INSERT INTO public.ops_handover_notes(workspace_id,title,note,created_by) VALUES(''bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'',''cross venue'',''no'',auth.uid())','staff cannot write handover into another workspace');
SELECT pg_temp.assert_denied('SELECT public.record_stock_count(''20000000-0000-0000-0000-000000000002'',10,''cross venue'')','stock RPC rejects product from another workspace');
SELECT public.record_stock_count('20000000-0000-0000-0000-000000000001',10,'RLS test count');
SELECT public.record_stock_movement('20000000-0000-0000-0000-000000000001','adjustment',1,'RLS test plus');
SELECT public.record_stock_movement('20000000-0000-0000-0000-000000000001','adjustment',-1,'RLS test restore');
SELECT public.record_audit_event('c2fc097b-3ef7-4080-9746-e3a525ed7ee5','rls_test_staff','test',NULL,'{"source":"sql_test"}'::jsonb);

-- Staff can create a handover, report maintenance and complete/reopen their own checklist.
INSERT INTO public.ops_shifts(id,workspace_id,shift_date,shift_type,status,opened_by)
VALUES('40000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5',current_date,'day','open',auth.uid());
INSERT INTO public.ops_task_checks(id,workspace_id,shift_id,task_id,completed,completed_by,completed_at)
VALUES('50000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5','40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',true,auth.uid(),now());
UPDATE public.ops_task_checks SET completed=false,completed_by=NULL,completed_at=NULL WHERE id='50000000-0000-0000-0000-000000000001';
UPDATE public.ops_shifts SET notes='Staff test note' WHERE id='40000000-0000-0000-0000-000000000001';
UPDATE public.ops_shifts SET status='completed',closed_by=auth.uid(),closed_at=now() WHERE id='40000000-0000-0000-0000-000000000001';
INSERT INTO public.ops_handover_notes(id,workspace_id,title,note,created_by)
VALUES('60000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5','RLS handover','Staff can create this note',auth.uid());
INSERT INTO public.ops_maintenance(id,workspace_id,title,description,priority,status,reported_by)
VALUES('70000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5','RLS maintenance','Staff can report this', 'normal','reported',auth.uid());
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.audit_log WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'staff cannot read full audit table');

-- Manager: management writes succeed; workspace and team administration remain owner/admin only.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
SELECT pg_temp.assert_allowed('UPDATE public.products SET name=name WHERE id=''20000000-0000-0000-0000-000000000001''','manager edits products');
INSERT INTO public.suppliers(id,workspace_id,name) VALUES('80000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5','RLS Test Supplier');
INSERT INTO public.stock_orders(id,workspace_id,order_cycle,status,order_date,supplier_id,created_by)
VALUES('90000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5','Wednesday','draft',current_date,'80000000-0000-0000-0000-000000000001',auth.uid());
INSERT INTO public.stock_order_items(id,order_id,product_id,quantity_to_order)
VALUES('a0000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',2);
SELECT public.record_stock_movement('20000000-0000-0000-0000-000000000001','delivery',2,'RLS test order receipt');
UPDATE public.stock_orders SET status='received' WHERE id='90000000-0000-0000-0000-000000000001';
SELECT pg_temp.assert_allowed('UPDATE public.ops_tasks SET title=title WHERE id=''30000000-0000-0000-0000-000000000001''','manager edits checklist templates');
INSERT INTO public.ops_events(id,workspace_id,title,created_by)
VALUES('b0000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5','RLS test event',auth.uid());
UPDATE public.ops_handover_notes SET status='resolved',resolved_by=auth.uid(),resolved_at=now() WHERE id='60000000-0000-0000-0000-000000000001';
UPDATE public.ops_maintenance SET assigned_to='10000000-0000-0000-0000-000000000001',status='assigned' WHERE id='70000000-0000-0000-0000-000000000001';
INSERT INTO public.product_pricing(workspace_id,product_id,cost_price,sell_price,sale_units_per_stock_unit,updated_by) VALUES('c2fc097b-3ef7-4080-9746-e3a525ed7ee5','20000000-0000-0000-0000-000000000001',1,2,1,auth.uid());
INSERT INTO public.sales_imports(id,workspace_id,period_start,period_end,imported_by,source_filename,file_fingerprint) VALUES('f0000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5',current_date-7,current_date,auth.uid(),'venue-a.csv','fixture-a');
INSERT INTO public.sales_lines(id,workspace_id,import_id,product_id,qty_sold,net_value,source_product_name) VALUES('f1000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5','f0000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',2,10,'RLS Test Product A');
INSERT INTO public.sales_name_aliases(workspace_id,source_name,product_id,created_by) VALUES('c2fc097b-3ef7-4080-9746-e3a525ed7ee5','RLS Test Till Name','20000000-0000-0000-0000-000000000001',auth.uid());
SELECT pg_temp.assert_denied('INSERT INTO public.sales_lines(workspace_id,import_id,product_id,qty_sold,net_value,source_product_name) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',''f0000000-0000-0000-0000-000000000002'',''20000000-0000-0000-0000-000000000001'',1,1,''cross-venue import'')','manager cannot attach a different venue import to sales lines');
SELECT pg_temp.assert_denied('INSERT INTO public.sales_imports(workspace_id,period_start,period_end,imported_by,source_filename,file_fingerprint) VALUES(''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'',current_date,current_date,''10000000-0000-0000-0000-000000000005'',''wrong-user.csv'',''wrong-user-hash'')','manager cannot attribute import to a user outside the workspace');
INSERT INTO public.storage_areas(id,workspace_id,name,sort_order) VALUES('d0000000-0000-0000-0000-000000000001','c2fc097b-3ef7-4080-9746-e3a525ed7ee5','RLS Test Area',999);
INSERT INTO public.product_areas(workspace_id,area_id,product_id,sort_order) VALUES('c2fc097b-3ef7-4080-9746-e3a525ed7ee5','d0000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',0);
SELECT set_config('test.stocktake_id',public.start_stocktake('c2fc097b-3ef7-4080-9746-e3a525ed7ee5','partial','d0000000-0000-0000-0000-000000000001','RLS stocktake test')::text,true);
SELECT pg_temp.assert_true((SELECT count(*)=1 FROM public.stocktake_counts WHERE stocktake_id=current_setting('test.stocktake_id')::uuid AND product_id='20000000-0000-0000-0000-000000000001'),'stocktake session created with assigned product');
SELECT pg_temp.assert_denied('UPDATE public.workspaces SET name=name WHERE id=''c2fc097b-3ef7-4080-9746-e3a525ed7ee5''','manager cannot change workspace settings');
SELECT pg_temp.assert_denied('UPDATE public.workspace_members SET role=''admin'' WHERE workspace_id=''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'' AND user_id=auth.uid()','manager cannot promote themselves');
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.audit_log WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'manager cannot read unrestricted audit table');
SELECT pg_temp.assert_true((SELECT count(*)>=1 FROM public.get_manager_audit_log('c2fc097b-3ef7-4080-9746-e3a525ed7ee5')),'manager receives redacted audit view');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
SELECT public.save_stocktake_count(current_setting('test.stocktake_id')::uuid,'20000000-0000-0000-0000-000000000001',7,'e0000000-0000-0000-0000-000000000001','RLS stocktake count');
SELECT public.submit_stocktake(current_setting('test.stocktake_id')::uuid);
SELECT pg_temp.assert_denied('SELECT public.complete_stocktake(current_setting(''test.stocktake_id'')::uuid)','staff cannot complete stocktake');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
SELECT public.complete_stocktake(current_setting('test.stocktake_id')::uuid);
SELECT pg_temp.assert_true((SELECT quantity=7 FROM public.stock_levels WHERE product_id='20000000-0000-0000-0000-000000000001'),'completed stocktake updates live stock');
SELECT pg_temp.assert_true((SELECT status='completed' FROM public.stocktakes WHERE id=current_setting('test.stocktake_id')::uuid),'manager completes submitted stocktake');
SELECT pg_temp.assert_true((SELECT count(*)>=1 FROM public.get_manager_audit_log('c2fc097b-3ef7-4080-9746-e3a525ed7ee5') WHERE action='stocktake_completed'),'stocktake completion uses controlled audit logging');
SELECT pg_temp.assert_true((SELECT count(*)>=1 FROM public.get_manager_audit_log('c2fc097b-3ef7-4080-9746-e3a525ed7ee5') WHERE action='stocktake_completed'),'manager audit view includes stocktake completion');

-- Admin: can manage venue records but cannot assign owner/admin roles directly.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
SELECT pg_temp.assert_allowed('UPDATE public.products SET name=name WHERE id=''20000000-0000-0000-0000-000000000001''','admin edits products');
SELECT pg_temp.assert_allowed('UPDATE public.workspaces SET name=name WHERE id=''c2fc097b-3ef7-4080-9746-e3a525ed7ee5''','admin can update workspace settings');
SELECT pg_temp.assert_denied('UPDATE public.workspace_members SET role=''owner'' WHERE workspace_id=''c2fc097b-3ef7-4080-9746-e3a525ed7ee5'' AND user_id=auth.uid()','admin cannot promote themselves or assign owner');

-- Owner: full venue administration and audit access.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','8320f05c-3883-4172-889d-469521bd0250',true);
SELECT pg_temp.assert_true(private.has_workspace_role('c2fc097b-3ef7-4080-9746-e3a525ed7ee5',ARRAY['owner']),'owner role resolves from current membership');
SELECT pg_temp.assert_allowed('UPDATE public.workspaces SET name=name WHERE id=''c2fc097b-3ef7-4080-9746-e3a525ed7ee5''','owner can update workspace settings');
SELECT pg_temp.assert_true((SELECT count(*)>=1 FROM public.audit_log WHERE workspace_id='c2fc097b-3ef7-4080-9746-e3a525ed7ee5'),'owner can read audit log');
SELECT pg_temp.assert_denied('TRUNCATE TABLE public.audit_log','owner cannot truncate audit log');
SELECT pg_temp.assert_denied('DELETE FROM public.audit_log WHERE id=(SELECT id FROM public.audit_log LIMIT 1)','owner cannot delete audit log');
SELECT pg_temp.assert_true(NOT has_function_privilege('authenticated','public.admin_review_signup(uuid,text,text)','EXECUTE'),'admin_review_signup is not exposed to authenticated');

-- One user in two workspaces: manager in A, staff in B. Role is resolved per requested workspace.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000004',true);
SELECT pg_temp.assert_true(private.has_workspace_role('c2fc097b-3ef7-4080-9746-e3a525ed7ee5',ARRAY['manager']),'dual user is manager in venue A');
SELECT pg_temp.assert_true(private.has_workspace_role('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',ARRAY['staff']),'dual user is staff in venue B');
SELECT pg_temp.assert_allowed('UPDATE public.products SET name=name WHERE id=''20000000-0000-0000-0000-000000000001''','dual user manager action succeeds in venue A');
SELECT pg_temp.assert_denied('UPDATE public.products SET name=name WHERE id=''20000000-0000-0000-0000-000000000002''','dual user cannot use venue A manager role in venue B');
SELECT pg_temp.assert_denied('INSERT INTO public.ops_events(workspace_id,title,created_by) VALUES(''bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'',''wrong venue event'',auth.uid())','dual user staff role cannot create event in venue B');

RESET ROLE;
ROLLBACK;
SELECT 'PASS: all role-security tests completed; fixture rows were rolled back.' AS result;
