revoke all on public.subscription_accounts from anon,authenticated;
grant select(id,workspace_id,plan_code,status,trial_ends_at,billing_email,venue_limit,created_at,updated_at,trial_started_at,subscription_started_at,current_period_end,cancelled_at,lifecycle_status)
on public.subscription_accounts to authenticated;
create or replace view public.platform_subscription_accounts
with (security_barrier=true,security_invoker=true)
as select sa.id,sa.workspace_id,sa.plan_code,sa.status,sa.trial_ends_at,sa.billing_email,
 NULL::text as billing_customer_id,NULL::text as billing_subscription_id,
 sa.venue_limit,sa.created_at,sa.updated_at,sa.trial_started_at,sa.subscription_started_at,
 sa.current_period_end,sa.cancelled_at,NULL::text as admin_notes,NULL::text as billing_provider,sa.lifecycle_status
from public.subscription_accounts sa where private.is_platform_admin();