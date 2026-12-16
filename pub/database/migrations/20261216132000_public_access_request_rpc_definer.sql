create or replace function public.submit_access_request(p_name text,p_venue_name text,p_email text,p_phone text,p_plan_code text,p_message text,p_website text)
returns jsonb language sql security definer set search_path=''
as $$ select private.submit_access_request(p_name,p_venue_name,p_email,p_phone,p_plan_code,p_message,p_website) $$;
revoke all on function public.submit_access_request(text,text,text,text,text,text,text) from public;
grant execute on function public.submit_access_request(text,text,text,text,text,text,text) to anon,authenticated;