-- 013: the two-argument stocktake completion overload is the implementation called by the UI wrapper.
CREATE OR REPLACE FUNCTION public.complete_stocktake(p_stocktake_id uuid,p_review_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_workspace uuid;v_status text;v_actor uuid:=(SELECT auth.uid());r record;v_count integer;
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 SELECT workspace_id,status INTO v_workspace,v_status FROM public.stocktakes WHERE id=p_stocktake_id FOR UPDATE;
 IF NOT FOUND OR NOT private.has_workspace_role(v_workspace,ARRAY['owner','admin','manager']) THEN RAISE EXCEPTION 'Manager access required'; END IF;
 IF v_status='completed' THEN RETURN; END IF;
 IF v_status NOT IN ('in_progress','submitted') THEN RAISE EXCEPTION 'Stocktake cannot be completed'; END IF;
 SELECT count(*) INTO v_count FROM public.stocktake_counts WHERE stocktake_id=p_stocktake_id AND counted_at IS NOT NULL;
 IF v_count=0 THEN RAISE EXCEPTION 'Count at least one product before completing'; END IF;
 FOR r IN SELECT product_id,counted_qty FROM public.stocktake_counts WHERE stocktake_id=p_stocktake_id AND counted_at IS NOT NULL ORDER BY product_id LOOP
  PERFORM public.record_stock_count(r.product_id,r.counted_qty,'Stocktake '||p_stocktake_id::text);
 END LOOP;
 UPDATE public.stocktakes SET status='completed',completed_by=v_actor,completed_at=pg_catalog.now(),review_note=nullif(pg_catalog.btrim(p_review_note),'') WHERE id=p_stocktake_id;
 PERFORM public.record_audit_event(v_workspace,'stocktake_completed','stocktake',p_stocktake_id,pg_catalog.jsonb_build_object('counts',v_count,'review_note',nullif(pg_catalog.btrim(p_review_note),'')));
END;
$function$;
REVOKE ALL ON FUNCTION public.complete_stocktake(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.complete_stocktake(uuid,text) TO authenticated,service_role;
