-- Rollback sales/pricing safety snapshot only after all security migrations are accepted.
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_product_pricing;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_sales_imports;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_sales_lines;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_sales_name_aliases;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_sales_manifest_20261215;
