-- LOCAL-ONLY pgTAP test. Run after the tenant foundation, company/venue
-- management, venue assignment, and function-only fix migrations.
-- The fixture and assertions run in one transaction and are rolled back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions, private, auth, pg_temp;

INSERT INTO auth.users (
 id,aud,role,email,encrypted_password,email_confirmed_at,
 raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) VALUES
 ('10000000-0000-4000-8000-000000000001','authenticated','authenticated','p1-owner-local@example.invalid','',now(),'{}','{}',now(),now()),
 ('10000000-0000-4000-8000-000000000002','authenticated','authenticated','p1-admin-local@example.invalid','',now(),'{}','{}',now(),now()),
 ('10000000-0000-4000-8000-000000000003','authenticated','authenticated','p1-manager-a-local@example.invalid','',now(),'{}','{}',now(),now()),
 ('10000000-0000-4000-8000-000000000004','authenticated','authenticated','p1-manager-b-local@example.invalid','',now(),'{}','{}',now(),now()),
 ('20000000-0000-4000-8000-000000000005','authenticated','authenticated','p1-staff-local@example.invalid','',now(),'{}','{}',now(),now());

INSERT INTO public.companies(id,name,created_by) VALUES
 ('30000000-0000-4000-8000-000000000001','Phase 1 Test Company One','10000000-0000-4000-8000-000000000001'),
 ('30000000-0000-4000-8000-000000000002','Phase 1 Test Company Two','20000000-0000-4000-8000-000000000005');
INSERT INTO public.venues(id,company_id,name,timezone,status) VALUES
 ('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Venue A','Europe/London','active'),
 ('40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','Venue B','Europe/London','active'),
 ('40000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000002','Venue C','Europe/London','active');
INSERT INTO public.company_memberships(company_id,user_id,role,status) VALUES
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','owner','active'),
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','admin','active'),
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','manager','active'),
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','manager','active'),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000005','staff','active');
INSERT INTO public.venue_memberships(company_id,venue_id,user_id) VALUES
 ('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003'),
 ('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000004');

SELECT plan(7);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT lives_ok($$SELECT public.save_company_venue('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','Venue A Updated','Test address','Europe/London','active')$$,'Manager A updates assigned Venue A');
SELECT throws_ok($$SELECT public.save_company_venue('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','Venue B Changed','Test address','Europe/London','active')$$,'P0001','You can only edit venues assigned to you.','Manager A is refused Venue B');
SELECT throws_ok($$SELECT public.save_company_venue('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','Venue A Updated','Test address','Europe/London','inactive')$$,'P0001','Only an owner or administrator can deactivate a venue.','Manager A cannot deactivate Venue A');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok($$SELECT public.save_company_venue('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','Venue B Owner Updated','Owner edit','Europe/London','active')$$,'Owner updates Venue B');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT lives_ok($$SELECT public.save_company_venue('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','Venue B Admin Updated','Admin edit','Europe/London','active')$$,'Admin updates Venue B');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT lives_ok($$SELECT public.save_company_venue('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','Venue B Manager Updated','Manager B edit','Europe/London','active')$$,'Manager B updates assigned Venue B');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000005","role":"authenticated"}',true);
SELECT throws_ok($$SELECT public.save_company_venue('30000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000003','Venue C Changed','Staff edit','Europe/London','active')$$,'P0001','You do not have permission to manage venues.','Staff cannot update a venue');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

-- These counts are queried after rollback; the result rows are generated by PostgreSQL.
SELECT
 (SELECT count(*) FROM auth.users WHERE id IN ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000005')) AS remaining_test_users,
 (SELECT count(*) FROM public.companies WHERE id IN ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002')) AS remaining_test_companies,
 (SELECT count(*) FROM public.venues WHERE id IN ('40000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000003')) AS remaining_test_venues;
