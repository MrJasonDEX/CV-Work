-- LOCAL-ONLY storage RLS test. Run with psql against the same local Supabase
-- PostgreSQL setup used by venue_authorisation_local.sql.
-- The migration, fixtures and storage objects are all rolled back.
-- Each case prints its actual row count or PostgreSQL error as a NOTICE.

\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path = public, extensions, private, auth, storage, pg_temp;

-- Apply the candidate migration transactionally so this file tests its policies.
\ir ../migrations/20261218133000_venue_policy_and_legacy_storage_hardening.sql

INSERT INTO storage.buckets (id, name, public)
VALUES ('tavernstack-documents', 'tavernstack-documents', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.users (
  id,aud,role,email,encrypted_password,email_confirmed_at,
  raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) VALUES
 ('51000000-0000-4000-8000-000000000001','authenticated','authenticated','storage-owner-local@example.invalid','',now(),'{}','{}',now(),now()),
 ('51000000-0000-4000-8000-000000000002','authenticated','authenticated','storage-manager-a-local@example.invalid','',now(),'{}','{}',now(),now()),
 ('51000000-0000-4000-8000-000000000003','authenticated','authenticated','storage-manager-b-local@example.invalid','',now(),'{}','{}',now(),now()),
 ('52000000-0000-4000-8000-000000000004','authenticated','authenticated','storage-outsider-local@example.invalid','',now(),'{}','{}',now(),now());

INSERT INTO public.companies(id,name,created_by) VALUES
 ('53000000-0000-4000-8000-000000000001','Storage Test Company A','51000000-0000-4000-8000-000000000001'),
 ('53000000-0000-4000-8000-000000000002','Storage Test Company B','52000000-0000-4000-8000-000000000004');

INSERT INTO public.venues(id,company_id,name,timezone,status) VALUES
 ('54000000-0000-4000-8000-000000000001','53000000-0000-4000-8000-000000000001','Storage Venue A','Europe/London','active'),
 ('54000000-0000-4000-8000-000000000002','53000000-0000-4000-8000-000000000001','Storage Venue B','Europe/London','active');

INSERT INTO public.company_memberships(company_id,user_id,role,status) VALUES
 ('53000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000001','owner','active'),
 ('53000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000002','manager','active'),
 ('53000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000003','manager','active'),
 ('53000000-0000-4000-8000-000000000002','52000000-0000-4000-8000-000000000004','staff','active');

INSERT INTO public.venue_memberships(company_id,venue_id,user_id) VALUES
 ('53000000-0000-4000-8000-000000000001','54000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000002'),
 ('53000000-0000-4000-8000-000000000001','54000000-0000-4000-8000-000000000002','51000000-0000-4000-8000-000000000003');

-- A temp assertion helper executes the tested statement as the current role.
CREATE FUNCTION public.storage_case(
  p_label text, p_sql text, p_expected_rows bigint,
  p_is_select boolean DEFAULT false, p_expect_error boolean DEFAULT false
) RETURNS void LANGUAGE plpgsql AS $case$
DECLARE v_rows bigint;
BEGIN
  BEGIN
    IF p_is_select THEN
      EXECUTE p_sql INTO v_rows;
    ELSE
      EXECUTE p_sql;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
    END IF;
    IF p_expect_error THEN
      RAISE NOTICE 'FAIL % unexpectedly succeeded row_count=%', p_label, v_rows;
    ELSIF v_rows = p_expected_rows THEN
      RAISE NOTICE 'PASS % row_count=%', p_label, v_rows;
    ELSE
      RAISE NOTICE 'FAIL % row_count=% expected=%', p_label, v_rows, p_expected_rows;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    IF p_expect_error THEN
      RAISE NOTICE 'PASS % error=%', p_label, SQLERRM;
    ELSE
      RAISE NOTICE 'FAIL % error=%', p_label, SQLERRM;
    END IF;
  END;
END
$case$;
GRANT EXECUTE ON FUNCTION public.storage_case(text,text,bigint,boolean,boolean) TO authenticated, anon;

-- Owner: all three operations succeed on company A / venue A / file.pdf.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"51000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT public.storage_case('owner INSERT companyA/venueA/file.pdf',
 $$INSERT INTO storage.objects(bucket_id,name) VALUES ('tavernstack-documents','53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf')$$,1);
SELECT public.storage_case('owner SELECT companyA/venueA/file.pdf',
 $$SELECT count(*) FROM storage.objects WHERE bucket_id='tavernstack-documents' AND name='53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf'$$,1,true);
SELECT public.storage_case('owner UPDATE companyA/venueA/file.pdf',
 $$UPDATE storage.objects SET metadata='{"updated_by":"owner"}'::jsonb WHERE bucket_id='tavernstack-documents' AND name='53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf'$$,1);
SELECT public.storage_case('owner DELETE cleanup companyA/venueA/file.pdf',
 $$DELETE FROM storage.objects WHERE bucket_id='tavernstack-documents' AND name='53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf'$$,1);
RESET ROLE;

-- Manager A: all three operations succeed on the assigned venue.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"51000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT public.storage_case('manager A INSERT companyA/venueA/file.pdf',
 $$INSERT INTO storage.objects(bucket_id,name) VALUES ('tavernstack-documents','53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf')$$,1);
SELECT public.storage_case('manager A SELECT companyA/venueA/file.pdf',
 $$SELECT count(*) FROM storage.objects WHERE bucket_id='tavernstack-documents' AND name='53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf'$$,1,true);
SELECT public.storage_case('manager A UPDATE companyA/venueA/file.pdf',
 $$UPDATE storage.objects SET metadata='{"updated_by":"manager-a"}'::jsonb WHERE bucket_id='tavernstack-documents' AND name='53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf'$$,1);
RESET ROLE;

-- Manager B is assigned to Venue B only: all access to Venue A is denied.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"51000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT public.storage_case('manager B SELECT denied companyA/venueA/file.pdf',
 $$SELECT count(*) FROM storage.objects WHERE bucket_id='tavernstack-documents' AND name='53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf'$$,0,true);
SELECT public.storage_case('manager B INSERT denied companyA/venueA/*',
 $$INSERT INTO storage.objects(bucket_id,name) VALUES ('tavernstack-documents','53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/manager-b-denied.pdf')$$,0,false,true);
SELECT public.storage_case('manager B UPDATE denied companyA/venueA/file.pdf',
 $$UPDATE storage.objects SET metadata='{"attempt":"manager-b"}'::jsonb WHERE bucket_id='tavernstack-documents' AND name='53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf'$$,0);
SELECT public.storage_case('manager B DELETE denied companyA/venueA/file.pdf',
 $$DELETE FROM storage.objects WHERE bucket_id='tavernstack-documents' AND name='53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf'$$,0);
RESET ROLE;

-- Outsider belongs to Company B: all access under Company A is denied.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"52000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT public.storage_case('outsider SELECT denied companyA/*',
 $$SELECT count(*) FROM storage.objects WHERE bucket_id='tavernstack-documents' AND name LIKE '53000000-0000-4000-8000-000000000001/%'$$,0,true);
SELECT public.storage_case('outsider INSERT denied companyA/*',
 $$INSERT INTO storage.objects(bucket_id,name) VALUES ('tavernstack-documents','53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/outsider-denied.pdf')$$,0,false,true);
SELECT public.storage_case('outsider UPDATE denied companyA/*',
 $$UPDATE storage.objects SET metadata='{"attempt":"outsider"}'::jsonb WHERE bucket_id='tavernstack-documents' AND name LIKE '53000000-0000-4000-8000-000000000001/%'$$,0);
SELECT public.storage_case('outsider DELETE denied companyA/*',
 $$DELETE FROM storage.objects WHERE bucket_id='tavernstack-documents' AND name LIKE '53000000-0000-4000-8000-000000000001/%'$$,0);
RESET ROLE;

-- Manager A is permitted to delete the file.pdf object in Venue A.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"51000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT public.storage_case('manager A DELETE companyA/venueA/file.pdf',
 $$DELETE FROM storage.objects WHERE bucket_id='tavernstack-documents' AND name='53000000-0000-4000-8000-000000000001/54000000-0000-4000-8000-000000000001/file.pdf'$$,1);
RESET ROLE;

-- Anonymous role has no documents SELECT policy.
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims','{"role":"anon"}',true);
DO $anon_case$
DECLARE n bigint;
BEGIN
  BEGIN
    SELECT count(*) INTO n FROM storage.objects
    WHERE bucket_id='tavernstack-documents';
    IF n = 0 THEN
      RAISE NOTICE 'PASS anon SELECT denied tavernstack-documents/* row_count=%', n;
    ELSE
      RAISE NOTICE 'FAIL anon SELECT unexpectedly visible row_count=%', n;
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS anon SELECT denied tavernstack-documents/* error=%', SQLERRM;
  END;
END
$anon_case$;
RESET ROLE;

ROLLBACK;

-- Actual counts after rollback: each must be zero.
SELECT
 (SELECT count(*) FROM storage.objects WHERE bucket_id='tavernstack-documents' AND name LIKE '53000000-0000-4000-8000-000000000001/%') AS remaining_test_objects,
 (SELECT count(*) FROM public.companies WHERE id IN ('53000000-0000-4000-8000-000000000001','53000000-0000-4000-8000-000000000002')) AS remaining_test_companies,
 (SELECT count(*) FROM public.venues WHERE id IN ('54000000-0000-4000-8000-000000000001','54000000-0000-4000-8000-000000000002')) AS remaining_test_venues,
 (SELECT count(*) FROM auth.users WHERE id IN ('51000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000002','51000000-0000-4000-8000-000000000003','52000000-0000-4000-8000-000000000004')) AS remaining_test_users;
