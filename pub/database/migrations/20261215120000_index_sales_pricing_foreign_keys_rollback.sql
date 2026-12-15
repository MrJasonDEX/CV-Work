-- Rollback 010: remove only the indexes introduced by this migration.
DROP INDEX IF EXISTS public.product_pricing_product_id_idx;
DROP INDEX IF EXISTS public.product_pricing_updated_by_idx;
DROP INDEX IF EXISTS public.sales_imports_imported_by_idx;
DROP INDEX IF EXISTS public.sales_lines_product_id_idx;
DROP INDEX IF EXISTS public.sales_name_aliases_product_id_idx;
DROP INDEX IF EXISTS public.sales_name_aliases_created_by_idx;
