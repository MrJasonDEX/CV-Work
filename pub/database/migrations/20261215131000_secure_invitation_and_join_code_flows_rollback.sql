REVOKE ALL ON FUNCTION public.accept_invitation(text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.consume_join_code(text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.review_join_request(uuid,boolean,text) FROM PUBLIC,anon,authenticated;
DROP FUNCTION public.accept_invitation(text);
DROP FUNCTION public.consume_join_code(text);
DROP FUNCTION public.review_join_request(uuid,boolean,text);
