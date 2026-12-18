create unique index if not exists supplier_invoice_lines_one_match_per_po_line
 on public.supplier_invoice_lines(invoice_id,purchase_order_line_id)
 where purchase_order_line_id is not null;