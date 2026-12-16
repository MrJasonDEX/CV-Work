create table if not exists public.platform_company_notes (
 workspace_id uuid primary key references public.workspaces(id) on delete cascade,
 notes text not null default '',
 updated_by uuid references auth.users(id),
 updated_at timestamptz not null default now()
);
alter table public.platform_company_notes enable row level security;
revoke all on public.platform_company_notes from anon,authenticated;
grant select,insert,update on public.platform_company_notes to authenticated;
drop policy if exists platform_company_notes_admin_all on public.platform_company_notes;
create policy platform_company_notes_admin_all on public.platform_company_notes for all to authenticated using (private.is_platform_admin()) with check (private.is_platform_admin());
insert into public.platform_company_notes(workspace_id,notes,updated_at)
select workspace_id,admin_notes,coalesce(updated_at,now()) from public.subscription_accounts
where nullif(trim(coalesce(admin_notes,'')),'') is not null
on conflict(workspace_id) do nothing;

revoke all on public.subscription_accounts from anon,authenticated;
grant select(id,workspace_id,plan_code,status,trial_ends_at,billing_email,billing_customer_id,billing_subscription_id,venue_limit,created_at,updated_at,trial_started_at,subscription_started_at,current_period_end,cancelled_at,billing_provider,lifecycle_status)
on public.subscription_accounts to authenticated;

create or replace view public.platform_subscription_accounts
with (security_barrier=true,security_invoker=true)
as select sa.id,sa.workspace_id,sa.plan_code,sa.status,sa.trial_ends_at,sa.billing_email,sa.billing_customer_id,sa.billing_subscription_id,sa.venue_limit,sa.created_at,sa.updated_at,sa.trial_started_at,sa.subscription_started_at,sa.current_period_end,sa.cancelled_at,NULL::text as admin_notes,sa.billing_provider,sa.lifecycle_status
from public.subscription_accounts sa where private.is_platform_admin();

create or replace view public.workspace_subscription_summary
with (security_barrier=true,security_invoker=true)
as
select sa.workspace_id,sa.plan_code,sa.lifecycle_status as status,sa.trial_ends_at,sa.venue_limit,sa.billing_email
from public.subscription_accounts sa
where exists(select 1 from public.workspace_members wm where wm.workspace_id=sa.workspace_id and wm.user_id=auth.uid() and wm.role='owner');

create or replace function public.platform_update_subscription(p_workspace_id uuid,p_plan_code text,p_lifecycle_status text,p_trial_ends_at timestamptz,p_venue_limit integer,p_billing_email text)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
 if not private.is_platform_admin() then raise exception 'Platform administrator access required'; end if;
 if p_lifecycle_status not in ('trial','active','paused','cancelled') then raise exception 'Choose a valid company status'; end if;
 if p_lifecycle_status='trial' and p_trial_ends_at is null then raise exception 'Set a trial end date for a trial subscription'; end if;
 if not exists(select 1 from public.subscription_plans where code=p_plan_code and active=true) then raise exception 'Choose an active plan'; end if;
 update public.subscription_accounts set plan_code=p_plan_code,lifecycle_status=p_lifecycle_status,
  status=case when p_lifecycle_status='paused' then 'past_due' else p_lifecycle_status end,
  trial_ends_at=p_trial_ends_at,venue_limit=greatest(1,coalesce(p_venue_limit,1)),
  billing_email=nullif(trim(coalesce(p_billing_email,'')),''),
  updated_at=now()
 where workspace_id=p_workspace_id;
 if not found then raise exception 'Company subscription record not found'; end if;
 return true;
end;
$$;
revoke all on function public.platform_update_subscription(uuid,text,text,timestamptz,integer,text) from public,anon;
grant execute on function public.platform_update_subscription(uuid,text,text,timestamptz,integer,text) to authenticated;