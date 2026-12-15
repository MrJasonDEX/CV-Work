-- 007: restore required read access to the stocktake module and route its audit write through the controlled logger.
GRANT SELECT ON public.product_areas,public.stocktake_counts,public.stocktakes,public.storage_areas TO authenticated;
GRANT INSERT,UPDATE,DELETE ON public.product_areas,public.storage_areas TO authenticated;
CREATE OR REPLACE FUNCTION public.complete_stocktake(p_stocktake_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_workspace uuid;v_status text;v_actor uuid:=(SELECT auth.uid());r record;v_count bigint;
BEGIN
 SELECT workspace_id,status INTO v_workspace,v_status FROM public.stocktakes WHERE id=p_stocktake_id FOR UPDATE;
 IF NOT FOUND OR NOT private.has_workspace_role(v_workspace,ARRAY['owner','admin','manager']) THEN RAISE EXCEPTION 'Manager access required'; END IF;
 IF v_status='completed' THEN RETURN; END IF;
 IF v_status NOT IN ('in_progress','submitted') THEN RAISE EXCEPTION 'Stocktake cannot be completed'; END IF;
 FOR r IN SELECT product_id,counted_qty FROM public.stocktake_counts WHERE stocktake_id=p_stocktake_id ORDER BY product_id LOOP
  PERFORM public.record_stock_count(r.product_id,r.counted_qty,'Stocktake '||p_stocktake_id::text);
 END LOOP;
 UPDATE public.stocktakes SET status='completed',completed_by=v_actor,completed_at=pg_catalog.now() WHERE id=p_stocktake_id;
 SELECT count(*) INTO v_count FROM public.stocktake_counts WHERE stocktake_id=p_stocktake_id;
 PERFORM public.record_audit_event(v_workspace,'stocktake_completed','stocktake',p_stocktake_id,pg_catalog.jsonb_build_object('counts',v_count));
END;
$function$;
REVOKE ALL ON FUNCTION public.start_stocktake(uuid,text,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.save_stocktake_count(uuid,uuid,numeric,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.submit_stocktake(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.complete_stocktake(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.start_stocktake(uuid,text,uuid,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.save_stocktake_count(uuid,uuid,numeric,uuid,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.submit_stocktake(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.complete_stocktake(uuid) TO authenticated,service_role;
