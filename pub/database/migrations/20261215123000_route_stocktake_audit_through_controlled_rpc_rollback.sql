-- Rollback 013: restore the previous direct audit insert in the stocktake completion overload.
CREATE OR REPLACE FUNCTION public.complete_stocktake(p_stocktake_id uuid,p_review_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_workspace uuid;v_status text;v_actor uuid:=auth.uid();r record;v_count integer;
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 SELECT workspace_id,status INTO v_workspace,v_status FROM public.stocktakes WHERE id=p_stocktake_id FOR UPDATE;
 IF NOT FOUND OR NOT private.has_workspace_role(v_workspace,array['owner','admin','manager']) THEN RAISE EXCEPTION 'Manager access required'; END IF;
 IF v_status='completed' THEN RETURN; END IF;
 IF v_status NOT IN ('in_progress','submitted') THEN RAISE EXCEPTION 'Stocktake cannot be completed'; END IF;
 SELECT count(*) INTO v_count FROM public.stocktake_counts WHERE stocktake_id=p_stocktake_id AND counted_at IS NOT NULL;
 IF v_count=0 THEN RAISE EXCEPTION 'Count at least one product before completing'; END IF;
 FOR r IN SELECT product_id,counted_qty FROM public.stocktake_counts WHERE stocktake_id=p_stocktake_id AND counted_at IS NOT NULL ORDER BY product_id LOOP
  PERFORM public.record_stock_count(r.product_id,r.counted_qty,'Stocktake '||p_stocktake_id::text);
 END LOOP;
 UPDATE public.stocktakes SET status='completed',completed_by=v_actor,completed_at=now(),review_note=nullif(btrim(p_review_note),'') WHERE id=p_stocktake_id;
 INSERT INTO public.audit_log(workspace_id,actor_user_id,action,entity_type,entity_id,details)
 VALUES(v_workspace,v_actor,'stocktake_completed','stocktake',p_stocktake_id,jsonb_build_object('counts',v_count,'review_note',nullif(btrim(p_review_note),'')));
END;
$function$;
