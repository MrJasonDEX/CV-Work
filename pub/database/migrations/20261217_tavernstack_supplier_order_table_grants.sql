-- Restore the Data API privileges required by the supplier and purchase-order UI.
-- Row access remains restricted by the existing company/venue RLS policies.
grant select, insert, update, delete on table
  public.suppliers,
  public.supplier_deals,
  public.supplier_product_prices,
  public.purchase_orders,
  public.purchase_order_lines
to authenticated;

-- Receipt and historical price rows are read through their existing scoped policies;
-- writes continue through the controlled database RPCs.
grant select on table
  public.purchase_receipts,
  public.purchase_receipt_lines,
  public.supplier_price_history
to authenticated;
