-- Allow active members to view their own venue's Revolut transfer history.
drop policy if exists "Workspace members can read their Revolut transfer payments"
  on public.revolut_transfer_payments;
create policy "Workspace members can read their Revolut transfer payments"
  on public.revolut_transfer_payments for select to authenticated
  using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = revolut_transfer_payments.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.status = 'active'
  ));
