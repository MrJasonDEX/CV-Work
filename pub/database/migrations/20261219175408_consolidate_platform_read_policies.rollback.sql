-- Rollback 20261219141000_consolidate_platform_read_policies.sql
drop policy if exists subscription_plans_platform_insert on public.subscription_plans;
drop policy if exists subscription_plans_platform_update on public.subscription_plans;
drop policy if exists subscription_plans_platform_delete on public.subscription_plans;
create policy "Platform admins manage plans" on public.subscription_plans for all to authenticated
using (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active))
with check (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));

drop policy if exists workspace_subscriptions_select on public.workspace_subscriptions;
drop policy if exists workspace_subscriptions_platform_insert on public.workspace_subscriptions;
drop policy if exists workspace_subscriptions_platform_update on public.workspace_subscriptions;
drop policy if exists workspace_subscriptions_platform_delete on public.workspace_subscriptions;
create policy "Workspace members can view their subscription" on public.workspace_subscriptions for select to authenticated
using (exists(select 1 from public.workspace_members wm where wm.workspace_id=workspace_subscriptions.workspace_id and wm.user_id=(select auth.uid()) and wm.status='active'));
create policy "Platform admins manage subscriptions" on public.workspace_subscriptions for all to authenticated
using (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active))
with check (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));

drop policy if exists workspaces_select_members on public.workspaces;
create policy workspaces_select_members on public.workspaces for select to authenticated using (private.is_workspace_member(id));
create policy "Platform admins can view all workspaces" on public.workspaces for select to authenticated
using (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
