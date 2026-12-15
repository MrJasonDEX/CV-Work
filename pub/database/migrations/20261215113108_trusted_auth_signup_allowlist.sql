CREATE TABLE public.auth_signup_allowlist (
 email text PRIMARY KEY CHECK(email=lower(email)),
 invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 source text NOT NULL,
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_signup_allowlist_expiry_idx ON public.auth_signup_allowlist(expires_at);
ALTER TABLE public.auth_signup_allowlist ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.auth_signup_allowlist FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.handle_new_bar_stock_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_allowed boolean;
BEGIN
 SELECT EXISTS(SELECT 1 FROM public.auth_signup_allowlist a WHERE a.email=lower(NEW.email) AND a.expires_at>pg_catalog.now()) INTO v_allowed;
 IF NOT v_allowed THEN RAISE EXCEPTION 'Public registration is disabled. Ask an organisation administrator for an invitation.'; END IF;
 DELETE FROM public.auth_signup_allowlist WHERE email=lower(NEW.email);
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.handle_new_bar_stock_user() FROM PUBLIC,anon,authenticated;
