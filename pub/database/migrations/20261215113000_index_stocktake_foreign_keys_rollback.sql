-- Rollback 008: remove only the indexes added for stocktake foreign keys.
DROP INDEX IF EXISTS public.product_areas_area_id_workspace_id_idx;
DROP INDEX IF EXISTS public.product_areas_product_id_workspace_id_idx;
DROP INDEX IF EXISTS public.product_areas_workspace_id_idx;
DROP INDEX IF EXISTS public.stocktake_counts_counted_by_idx;
DROP INDEX IF EXISTS public.stocktake_counts_product_id_workspace_id_idx;
DROP INDEX IF EXISTS public.stocktake_counts_workspace_id_idx;
DROP INDEX IF EXISTS public.stocktakes_area_id_workspace_id_idx;
DROP INDEX IF EXISTS public.stocktakes_completed_by_idx;
DROP INDEX IF EXISTS public.stocktakes_started_by_idx;
