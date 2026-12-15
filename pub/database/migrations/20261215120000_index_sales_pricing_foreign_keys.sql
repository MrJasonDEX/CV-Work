-- 010: cover the six additional sales/pricing foreign keys.
CREATE INDEX IF NOT EXISTS product_pricing_product_id_idx ON public.product_pricing(product_id);
CREATE INDEX IF NOT EXISTS product_pricing_updated_by_idx ON public.product_pricing(updated_by);
CREATE INDEX IF NOT EXISTS sales_imports_imported_by_idx ON public.sales_imports(imported_by);
CREATE INDEX IF NOT EXISTS sales_lines_product_id_idx ON public.sales_lines(product_id);
CREATE INDEX IF NOT EXISTS sales_name_aliases_product_id_idx ON public.sales_name_aliases(product_id);
CREATE INDEX IF NOT EXISTS sales_name_aliases_created_by_idx ON public.sales_name_aliases(created_by);
