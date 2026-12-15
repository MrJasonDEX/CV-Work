-- Rollback extra stocktake snapshot only; retain until security migration rollback is no longer needed.
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_product_areas;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_stocktake_counts;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_stocktakes;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_storage_areas;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_extra_manifest_20261215;
