-- Add covering indexes for foreign keys flagged by the Supabase performance advisor.
-- Safe to re-run: existing valid, non-partial indexes with the FK columns as their
-- leading key columns are retained. No existing indexes are dropped or changed.
DO $$
DECLARE fk record; column_list text; index_name text;
BEGIN
  FOR fk IN
    SELECT c.oid AS table_oid, c.relname AS table_name, ns.nspname AS schema_name,
           con.conname, con.conkey
    FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace ns ON ns.oid = c.relnamespace
    WHERE con.contype = 'f' AND ns.nspname = 'public'
      AND NOT EXISTS (
        SELECT 1 FROM pg_index i
        WHERE i.indrelid = c.oid AND i.indisvalid AND i.indpred IS NULL
          AND i.indnkeyatts >= cardinality(con.conkey)
          AND (SELECT array_agg(k.attnum ORDER BY k.ord)
               FROM unnest(i.indkey::smallint[]) WITH ORDINALITY k(attnum, ord)
               WHERE k.ord <= cardinality(con.conkey)) = con.conkey
      )
  LOOP
    SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY k.ord)
      INTO column_list
    FROM unnest(fk.conkey) WITH ORDINALITY k(attnum, ord)
    JOIN pg_attribute a ON a.attrelid = fk.table_oid AND a.attnum = k.attnum;
    index_name := left(fk.table_name, 38) || '_fk_' || substr(md5(fk.conname), 1, 8);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I.%I (%s)',
                   index_name, fk.schema_name, fk.table_name, column_list);
  END LOOP;
END
$$;
