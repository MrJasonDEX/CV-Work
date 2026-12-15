-- 012: use composite leading indexes for the three product/workspace foreign keys.
DROP INDEX IF EXISTS public.product_pricing_product_id_idx;
DROP INDEX IF EXISTS public.sales_lines_product_id_idx;
DROP INDEX IF EXISTS public.sales_name_aliases_product_id_idx;
CREATE INDEX IF NOT EXISTS product_pricing_product_id_workspace_id_idx ON public.product_pricing(product_id,workspace_id);
CREATE INDEX IF NOT EXISTS sales_lines_product_id_workspace_id_idx ON public.sales_lines(product_id,workspace_id);
CREATE INDEX IF NOT EXISTS sales_name_aliases_product_id_workspace_id_idx ON public.sales_name_aliases(product_id,workspace_id);
