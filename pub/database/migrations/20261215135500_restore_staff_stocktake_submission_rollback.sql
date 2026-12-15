CREATE OR REPLACE FUNCTION private.submit_stocktake_core(p_stocktake_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_workspace uuid; v_status text;
BEGIN
 SELECT workspace_id,status INTO v_workspace,v_status FROM public.stocktakes WHERE id=p_stocktake_id FOR UPDATE;
 IF NOT FOUND OR NOT private.has_workspace_role(v_workspace,ARRAY['owner','admin','manager']) THEN RAISE EXCEPTION 'Manager access required'; END IF;
 IF v_status<>'in_progress' THEN RAISE EXCEPTION 'Stocktake cannot be submitted'; END IF;
 UPDATE public.stocktakes SET status='submitted',submitted_at=pg_catalog.now() WHERE id=p_stocktake_id;
END;
$fn$;
