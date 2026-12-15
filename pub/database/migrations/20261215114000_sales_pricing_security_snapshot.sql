-- Snapshot the four sales/pricing tables before grant and index changes.
DO $snapshot$
DECLARE t text; tables text[]:=ARRAY['product_pricing','sales_imports','sales_lines','sales_name_aliases'];
BEGIN
 CREATE TABLE private.bar_stock_security_snapshot_sales_manifest_20261215(
   table_name text PRIMARY KEY,row_count bigint NOT NULL,captured_at timestamptz NOT NULL DEFAULT now()
 );
 FOREACH t IN ARRAY tables LOOP
  EXECUTE format('CREATE TABLE private.%I AS TABLE public.%I','bar_stock_security_snapshot_20261215_'||t,t);
  EXECUTE format('INSERT INTO private.bar_stock_security_snapshot_sales_manifest_20261215(table_name,row_count) SELECT %L,count(*) FROM private.%I',t,'bar_stock_security_snapshot_20261215_'||t);
 END LOOP;
 REVOKE ALL ON TABLE private.bar_stock_security_snapshot_sales_manifest_20261215 FROM PUBLIC,anon,authenticated;
 REVOKE ALL ON TABLE private.bar_stock_security_snapshot_20261215_product_pricing,private.bar_stock_security_snapshot_20261215_sales_imports,private.bar_stock_security_snapshot_20261215_sales_lines,private.bar_stock_security_snapshot_20261215_sales_name_aliases FROM PUBLIC,anon,authenticated;
END
$snapshot$;
