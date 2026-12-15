-- BAR STOCK AI production safety snapshot: 15 December 2026.
-- Copies all existing application rows into the non-exposed private schema before security changes.
DO $snapshot$
DECLARE
  t text;
  tables text[] := ARRAY[
    'workspaces','workspace_members','access_requests','usernames','products','suppliers',
    'stock_levels','stock_movements','stock_orders','stock_order_items','ops_shifts',
    'ops_tasks','ops_task_checks','ops_handover_notes','ops_maintenance','ops_events','audit_log'
  ];
  snapshot_name text;
BEGIN
  IF to_regclass('private.bar_stock_security_snapshot_manifest_20261215') IS NOT NULL THEN
    RAISE EXCEPTION 'Security snapshot already exists; refusing to overwrite it';
  END IF;
  CREATE TABLE private.bar_stock_security_snapshot_manifest_20261215 (
    table_name text PRIMARY KEY,
    row_count bigint NOT NULL,
    captured_at timestamptz NOT NULL DEFAULT now()
  );
  FOREACH t IN ARRAY tables LOOP
    snapshot_name := 'bar_stock_security_snapshot_20261215_' || t;
    IF to_regclass(format('private.%I', snapshot_name)) IS NOT NULL THEN
      RAISE EXCEPTION 'Snapshot table % already exists', snapshot_name;
    END IF;
    EXECUTE format('CREATE TABLE private.%I AS TABLE public.%I', snapshot_name, t);
    EXECUTE format(
      'INSERT INTO private.bar_stock_security_snapshot_manifest_20261215(table_name,row_count) SELECT %L,count(*) FROM private.%I',
      t, snapshot_name
    );
  END LOOP;
  REVOKE ALL ON TABLE private.bar_stock_security_snapshot_manifest_20261215 FROM PUBLIC, anon, authenticated;
  REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC, anon, authenticated;
END
$snapshot$;
