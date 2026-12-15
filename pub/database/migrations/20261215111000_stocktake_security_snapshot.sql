-- Additional snapshot for the four stocktake tables discovered in the live schema.
DO $snapshot$
DECLARE t text; tables text[]:=ARRAY['product_areas','stocktake_counts','stocktakes','storage_areas'];
BEGIN
 CREATE TABLE private.bar_stock_security_snapshot_extra_manifest_20261215(
   table_name text PRIMARY KEY,row_count bigint NOT NULL,captured_at timestamptz NOT NULL DEFAULT now()
 );
 FOREACH t IN ARRAY tables LOOP
  EXECUTE format('CREATE TABLE private.%I AS TABLE public.%I','bar_stock_security_snapshot_20261215_'||t,t);
  EXECUTE format('INSERT INTO private.bar_stock_security_snapshot_extra_manifest_20261215(table_name,row_count) SELECT %L,count(*) FROM private.%I',t,'bar_stock_security_snapshot_20261215_'||t);
 END LOOP;
 REVOKE ALL ON TABLE private.bar_stock_security_snapshot_extra_manifest_20261215 FROM PUBLIC,anon,authenticated;
 REVOKE ALL ON TABLE private.bar_stock_security_snapshot_20261215_product_areas,private.bar_stock_security_snapshot_20261215_stocktake_counts,private.bar_stock_security_snapshot_20261215_stocktakes,private.bar_stock_security_snapshot_20261215_storage_areas FROM PUBLIC,anon,authenticated;
END
$snapshot$;
