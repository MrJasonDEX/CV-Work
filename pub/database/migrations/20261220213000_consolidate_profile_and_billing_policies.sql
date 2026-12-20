-- Consolidate overlapping SELECT policies without changing who can see billing/profile data.
drop policy if exists profiles_select_self on public.profiles;
drop policy if exists profiles_select_workspace_colleagues on public.profiles;
create policy profiles_select_self_or_workspace_colleagues on public.profiles
for select to authenticated using (
  id=(select auth.uid())
  or exists(
    select 1 from public.workspace_members wm
    where wm.user_id=profiles.id and private.is_workspace_member(wm.workspace_id)
  )
  or exists(
    select 1 from public.access_requests ar
    where ar.user_id=profiles.id and ar.status='pending'
      and private.has_workspace_role(ar.workspace_id,array['owner','admin','manager']::text[])
  )
);

drop policy if exists "Platform admins can read Revolut transfer payments" on public.revolut_transfer_payments;
drop policy if exists "Workspace members can read their Revolut transfer payments" on public.revolut_transfer_payments;
create policy revolut_transfer_payments_select_admin_or_member on public.revolut_transfer_payments
for select to authenticated using (
  exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active)
  or exists(select 1 from public.workspace_members wm
    where wm.workspace_id=revolut_transfer_payments.workspace_id
      and wm.user_id=(select auth.uid()) and wm.status='active')
);

drop policy if exists "Platform admins manage payment requests" on public.workspace_payment_requests;
drop policy if exists "Venue billing admins can view payment requests" on public.workspace_payment_requests;
create policy workspace_payment_requests_select_admins on public.workspace_payment_requests
for select to authenticated using (
  exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active)
  or exists(select 1 from public.workspace_members wm
    where wm.workspace_id=workspace_payment_requests.workspace_id
      and wm.user_id=(select auth.uid()) and wm.status='active' and wm.role in ('owner','admin'))
);
create policy workspace_payment_requests_insert_platform_admins on public.workspace_payment_requests
for insert to authenticated with check (
  exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active)
);
create policy workspace_payment_requests_update_platform_admins on public.workspace_payment_requests
for update to authenticated using (
  exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active)
) with check (
  exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active)
);
create policy workspace_payment_requests_delete_platform_admins on public.workspace_payment_requests
for delete to authenticated using (
  exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active)
);
