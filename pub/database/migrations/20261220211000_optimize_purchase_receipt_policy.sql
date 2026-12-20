drop policy if exists purchase_order_receipts_insert_managers on public.purchase_order_receipts;
create policy purchase_order_receipts_insert_managers on public.purchase_order_receipts
for insert to authenticated with check (
  received_by=(select auth.uid())
  and private.has_workspace_role(workspace_id,array['owner','admin','manager']::text[])
  and coalesce((select current_setting('app.purchase_order_receiving',true)),'')='true'
);