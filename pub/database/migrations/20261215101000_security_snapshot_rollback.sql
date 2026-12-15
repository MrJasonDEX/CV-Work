-- Rollback for 20261215101000_security_snapshot.sql
-- This intentionally removes only the private safety snapshot, never production application data.
-- Do not run until all security migrations have been accepted and the backup is no longer required.
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_access_requests;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_audit_log;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_ops_events;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_ops_handover_notes;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_ops_maintenance;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_ops_shifts;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_ops_task_checks;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_ops_tasks;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_products;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_stock_levels;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_stock_movements;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_stock_order_items;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_stock_orders;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_suppliers;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_usernames;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_workspace_members;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_20261215_workspaces;
DROP TABLE IF EXISTS private.bar_stock_security_snapshot_manifest_20261215;
