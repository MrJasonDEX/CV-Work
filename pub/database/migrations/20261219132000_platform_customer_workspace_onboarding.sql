create or replace function private.create_platform_customer_workspace(
 p_user_id uuid,p_name text,p_slug text,p_plan_id uuid,p_billing_email text,p_created_by uuid
) returns uuid language plpgsql security definer set search_path=''
as $$
declare v_workspace_id uuid; v_trial_days integer;
begin
 if p_user_id is null or p_created_by is null then raise exception 'Customer and platform owner are required'; end if;
 if p_name is null or length(trim(p_name)) not between 2 and 120 then raise exception 'Venue name must be between 2 and 120 characters'; end if;
 if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Invalid venue slug'; end if;
 select trial_days into v_trial_days from public.subscription_plans where id=p_plan_id and is_active;
 if not found then raise exception 'Select an active subscription plan'; end if;
 insert into public.workspaces(name,slug,created_by) values(trim(p_name),p_slug,p_user_id) returning id into v_workspace_id;
 insert into public.workspace_members(workspace_id,user_id,role,status) values(v_workspace_id,p_user_id,'owner','active');
 insert into public.workspace_subscriptions(workspace_id,plan_id,status,billing_provider,billing_email,started_at,trial_ends_at,current_period_start,current_period_end,created_by)
 values(v_workspace_id,p_plan_id,'trialing','manual',lower(trim(p_billing_email)),now(),case when v_trial_days>0 then now()+make_interval(days=>v_trial_days) else null end,now(),case when v_trial_days>0 then now()+make_interval(days=>v_trial_days) else null end,p_created_by);
 insert into public.platform_audit_log(actor_user_id,action,entity_type,entity_id,details)
 values(p_created_by,'customer_workspace_created','workspace',v_workspace_id::text,jsonb_build_object('email',lower(trim(p_billing_email)),'plan_id',p_plan_id));
 return v_workspace_id;
end;$$;
revoke all on function private.create_platform_customer_workspace(uuid,text,text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function private.create_platform_customer_workspace(uuid,text,text,uuid,text,uuid) to service_role;