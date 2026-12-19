-- Fold platform visibility into existing SELECT policies and split write policies,
-- avoiding duplicate permissive SELECT policy evaluation.
drop policy if exists "Platform admins manage plans" on public.subscription_plans;
drop policy if exists subscription_plans_platform_insert on public.subscription_plans;
drop policy if exists subscription_plans_platform_update on public.subscription_plans;
drop policy if exists subscription_plans_platform_delete on public.subscription_plans;
create policy subscription_plans_platform_insert on public.subscription_plans
for insert to authenticated with check (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
create policy subscription_plans_platform_update on public.subscription_plans
for update to authenticated using (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active))
with check (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
create policy subscription_plans_platform_delete on public.subscription_plans
for delete to authenticated using (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));

drop policy if exists "Platform admins manage subscriptions" on public.workspace_subscriptions;
drop policy if exists "Workspace members can view their subscription" on public.workspace_subscriptions;
create policy workspace_subscriptions_select on public.workspace_subscriptions
for select to authenticated using (
 exists(select 1 from public.workspace_members wm where wm.workspace_id=workspace_subscriptions.workspace_id and wm.user_id=(select auth.uid()) and wm.status='active')
 or exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active)
);
create policy workspace_subscriptions_platform_insert on public.workspace_subscriptions
for insert to authenticated with check (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
create policy workspace_subscriptions_platform_update on public.workspace_subscriptions
for update to authenticated using (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active))
with check (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
create policy workspace_subscriptions_platform_delete on public.workspace_subscriptions
for delete to authenticated using (exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));

drop policy if exists "Platform admins can view all workspaces" on public.workspaces;
drop policy if exists workspaces_select_members on public.workspaces;
create policy workspaces_select_members on public.workspaces
for select to authenticated using (
 private.is_workspace_member(id)
 or exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active)
);
