-- Rollback for stocktake_sessions_and_areas
-- Run only if the stocktake feature must be removed.
drop function if exists public.complete_stocktake(uuid);
drop function if exists public.submit_stocktake(uuid);
drop function if exists public.save_stocktake_count(uuid,uuid,numeric,uuid,text);
drop function if exists public.start_stocktake(uuid,text,uuid,text);
drop table if exists public.stocktake_counts cascade;
drop table if exists public.stocktakes cascade;
drop table if exists public.product_areas cascade;
drop table if exists public.storage_areas cascade;
drop index if exists public.products_id_workspace_uidx;
