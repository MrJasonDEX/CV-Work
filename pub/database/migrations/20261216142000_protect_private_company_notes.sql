revoke all on public.subscription_accounts from anon,authenticated;
create or replace view public.platform_subscription_accounts
with (security_barrier=true)
as select sa.* from public.subscription_accounts sa where private.is_platform_admin();
create or replace view public.workspace_subscription_summary
with (security_barrier=true)
as
select sa.workspace_id,sa.plan_code,sa.lifecycle_status as status,sa.trial_ends_at,sa.venue_limit,sa.billing_email
from public.subscription_accounts sa
where exists(select 1 from public.workspace_members wm where wm.workspace_id=sa.workspace_id and wm.user_id=auth.uid() and wm.role='owner');
grant select on public.platform_subscription_accounts to authenticated;
grant select on public.workspace_subscription_summary to authenticated;

create or replace function public.platform_update_subscription(p_workspace_id uuid,p_plan_code text,p_lifecycle_status text,p_trial_ends_at timestamptz,p_venue_limit integer,p_billing_email text,p_admin_notes text)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
 if not private.is_platform_admin() then raise exception 'Platform administrator access required'; end if;
 if p_lifecycle_status not in ('trial','active','paused','cancelled') then raise exception 'Choose a valid company status'; end if;
 if p_lifecycle_status='trial' and p_trial_ends_at is null then raise exception 'Set a trial end date for a trial subscription'; end if;
 if not exists(select 1 from public.subscription_plans where code=p_plan_code and active=true) then raise exception 'Choose an active plan'; end if;
 update public.subscription_accounts set
  plan_code=p_plan_code,
  lifecycle_status=p_lifecycle_status,
  status=case when p_lifecycle_status='paused' then 'past_due' else p_lifecycle_status end,
  trial_ends_at=p_trial_ends_at,
  venue_limit=greatest(1,coalesce(p_venue_limit,1)),
  billing_email=nullif(trim(coalesce(p_billing_email,'')),''),
  admin_notes=nullif(trim(coalesce(p_admin_notes,'')),''),
  updated_at=now()
 where workspace_id=p_workspace_id;
 if not found then raise exception 'Company subscription record not found'; end if;
 return true;
end;
$$;
revoke all on function public.platform_update_subscription(uuid,text,text,timestamptz,integer,text,text) from public,anon;
grant execute on function public.platform_update_subscription(uuid,text,text,timestamptz,integer,text,text) to authenticated;