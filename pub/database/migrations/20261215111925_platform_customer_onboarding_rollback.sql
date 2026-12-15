DROP FUNCTION IF EXISTS public.accept_platform_invitation(text);
DROP FUNCTION IF EXISTS private.accept_platform_invitation_core(text);
DROP POLICY IF EXISTS platform_admin_self_read ON public.platform_admins;
DROP TABLE public.platform_audit_log;
DROP TABLE public.platform_invitations;
DROP TABLE public.platform_admins;
