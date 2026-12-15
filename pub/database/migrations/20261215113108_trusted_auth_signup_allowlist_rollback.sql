CREATE OR REPLACE FUNCTION public.handle_new_bar_stock_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
BEGIN
 IF coalesce(NEW.raw_user_meta_data ->> 'bar_stock_invite','false') <> 'true' THEN
  RAISE EXCEPTION 'Public registration is disabled. Ask an organisation administrator for an invitation.';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.handle_new_bar_stock_user() FROM PUBLIC,anon,authenticated;
DROP TABLE public.auth_signup_allowlist;
