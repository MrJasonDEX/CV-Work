-- Give self-serve workspace creation the same trial subscription as platform onboarding.
create or replace function public.create_workspace(p_name text,p_slug text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid:=auth.uid();v_workspace_id uuid;v_plan_id uuid;v_trial_days integer;v_email text;
begin
 if v_user_id is null then raise exception 'Authentication required'; end if;
 if p_name is null or length(trim(p_name)) not between 2 and 120 then raise exception 'Workspace name must be between 2 and 120 characters'; end if;
 if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Use a lowercase URL slug with letters, numbers and hyphens'; end if;
 insert into public.workspaces(name,slug,created_by) values(trim(p_name),p_slug,v_user_id) returning id into v_workspace_id;
 insert into public.workspace_members(workspace_id,user_id,role,status) values(v_workspace_id,v_user_id,'owner','active');
 select id,trial_days into v_plan_id,v_trial_days from public.subscription_plans where is_active=true and currency='gbp' and billing_interval='month' order by sort_order,price_amount limit 1;
 select email into v_email from auth.users where id=v_user_id;
 if v_plan_id is not null then
  insert into public.workspace_subscriptions(workspace_id,plan_id,status,billing_provider,billing_email,started_at,trial_ends_at,created_by)
  values(v_workspace_id,v_plan_id,'trialing','manual',v_email,now(),case when coalesce(v_trial_days,0)>0 then now()+make_interval(days=>v_trial_days) else null end,v_user_id);
 end if;
 return v_workspace_id;
end;
$$;
revoke all on function public.create_workspace(text,text) from public,anon;
grant execute on function public.create_workspace(text,text) to authenticated;
