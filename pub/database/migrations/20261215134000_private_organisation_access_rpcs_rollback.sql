DROP FUNCTION IF EXISTS public.review_join_request(uuid,boolean,text);
DROP FUNCTION IF EXISTS public.consume_join_code(text);
DROP FUNCTION IF EXISTS public.accept_invitation(text);
DROP FUNCTION IF EXISTS private.review_join_request_core(uuid,boolean,text);
DROP FUNCTION IF EXISTS private.consume_join_code_core(text);
DROP FUNCTION IF EXISTS private.accept_invitation_core(text);
DROP INDEX IF EXISTS public.join_codes_organisation_id_idx;
