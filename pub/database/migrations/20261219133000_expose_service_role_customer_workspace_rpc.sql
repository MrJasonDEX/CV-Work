create or replace function public.create_platform_customer_workspace(p_user_id uuid,p_name text,p_slug text,p_plan_id uuid,p_billing_email text,p_created_by uuid)
returns uuid language sql security invoker set search_path=''
as $$ select private.create_platform_customer_workspace(p_user_id,p_name,p_slug,p_plan_id,p_billing_email,p_created_by) $$;
revoke all on function public.create_platform_customer_workspace(uuid,text,text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.create_platform_customer_workspace(uuid,text,text,uuid,text,uuid) to service_role;