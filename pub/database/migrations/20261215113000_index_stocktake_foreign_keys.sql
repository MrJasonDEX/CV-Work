-- 008: indexes for the nine additional stocktake foreign keys.
CREATE INDEX IF NOT EXISTS product_areas_area_id_workspace_id_idx ON public.product_areas(area_id,workspace_id);
CREATE INDEX IF NOT EXISTS product_areas_product_id_workspace_id_idx ON public.product_areas(product_id,workspace_id);
CREATE INDEX IF NOT EXISTS product_areas_workspace_id_idx ON public.product_areas(workspace_id);
CREATE INDEX IF NOT EXISTS stocktake_counts_counted_by_idx ON public.stocktake_counts(counted_by);
CREATE INDEX IF NOT EXISTS stocktake_counts_product_id_workspace_id_idx ON public.stocktake_counts(product_id,workspace_id);
CREATE INDEX IF NOT EXISTS stocktake_counts_workspace_id_idx ON public.stocktake_counts(workspace_id);
CREATE INDEX IF NOT EXISTS stocktakes_area_id_workspace_id_idx ON public.stocktakes(area_id,workspace_id);
CREATE INDEX IF NOT EXISTS stocktakes_completed_by_idx ON public.stocktakes(completed_by);
CREATE INDEX IF NOT EXISTS stocktakes_started_by_idx ON public.stocktakes(started_by);
