-- Cover foreign-key lookups used by delivery receipt and stocktake workflows.
create index if not exists purchase_order_receipts_line_id_idx
  on public.purchase_order_receipts (purchase_order_line_id);

create index if not exists purchase_order_receipts_received_by_idx
  on public.purchase_order_receipts (received_by);

create index if not exists purchase_order_receipts_stock_item_idx
  on public.purchase_order_receipts (stock_item_id);

create index if not exists stocktakes_completed_by_idx
  on public.stocktakes (completed_by);

create index if not exists stocktakes_created_by_idx
  on public.stocktakes (created_by);
