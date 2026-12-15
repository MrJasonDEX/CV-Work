DO $move$
DECLARE r record; ddl text;
BEGIN
 FOR r IN
  SELECT p.oid,p.proname,pg_get_function_identity_arguments(p.oid) AS identity_args
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname IN
   ('complete_stocktake','get_manager_audit_log','record_audit_event','record_stock_count','record_stock_movement','save_stocktake_count','start_stocktake','submit_stocktake')
   AND NOT (p.proname='complete_stocktake' AND pg_get_function_identity_arguments(p.oid)='p_stocktake_id uuid')
 LOOP
  ddl:=pg_get_functiondef(r.oid);
  ddl:=replace(ddl,'FUNCTION public.'||r.proname||'(','FUNCTION private.'||r.proname||'_core(');
  EXECUTE ddl;
 END LOOP;
END
$move$;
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
CREATE OR REPLACE FUNCTION public.complete_stocktake(p_stocktake_id uuid) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.complete_stocktake_core(p_stocktake_id,NULL::text); $fn$;
CREATE OR REPLACE FUNCTION public.complete_stocktake(p_stocktake_id uuid,p_review_note text) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.complete_stocktake_core(p_stocktake_id,p_review_note); $fn$;
CREATE OR REPLACE FUNCTION public.get_manager_audit_log(p_workspace_id uuid) RETURNS TABLE(id uuid,action text,entity_type text,created_at timestamptz) LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $fn$ SELECT * FROM private.get_manager_audit_log_core(p_workspace_id); $fn$;
CREATE OR REPLACE FUNCTION public.record_audit_event(p_workspace_id uuid,p_action text,p_entity_type text DEFAULT NULL,p_entity_id uuid DEFAULT NULL,p_details jsonb DEFAULT '{}'::jsonb) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.record_audit_event_core(p_workspace_id,p_action,p_entity_type,p_entity_id,p_details); $fn$;
CREATE OR REPLACE FUNCTION public.record_stock_count(p_product_id uuid,p_counted_quantity numeric,p_note text DEFAULT NULL) RETURNS numeric LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.record_stock_count_core(p_product_id,p_counted_quantity,p_note); $fn$;
CREATE OR REPLACE FUNCTION public.record_stock_movement(p_product_id uuid,p_movement_type text,p_quantity_delta numeric,p_note text DEFAULT NULL) RETURNS numeric LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.record_stock_movement_core(p_product_id,p_movement_type,p_quantity_delta,p_note); $fn$;
CREATE OR REPLACE FUNCTION public.save_stocktake_count(p_stocktake_id uuid,p_product_id uuid,p_counted_qty numeric,p_client_id uuid,p_note text DEFAULT NULL) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.save_stocktake_count_core(p_stocktake_id,p_product_id,p_counted_qty,p_client_id,p_note); $fn$;
CREATE OR REPLACE FUNCTION public.start_stocktake(p_workspace_id uuid,p_type text,p_area_id uuid DEFAULT NULL,p_note text DEFAULT NULL) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.start_stocktake_core(p_workspace_id,p_type,p_area_id,p_note); $fn$;
CREATE OR REPLACE FUNCTION public.submit_stocktake(p_stocktake_id uuid) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT private.submit_stocktake_core(p_stocktake_id); $fn$;
DO $grants$
DECLARE r record;
BEGIN
 FOR r IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname IN ('complete_stocktake_core','get_manager_audit_log_core','record_audit_event_core','record_stock_count_core','record_stock_movement_core','save_stocktake_count_core','start_stocktake_core','submit_stocktake_core')
 LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon',r.oid::regprocedure);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',r.oid::regprocedure);
 END LOOP;
END
$grants$;
REVOKE ALL ON FUNCTION public.complete_stocktake(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.complete_stocktake(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_manager_audit_log(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.record_audit_event(uuid,text,text,uuid,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.record_stock_count(uuid,numeric,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.record_stock_movement(uuid,text,numeric,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.save_stocktake_count(uuid,uuid,numeric,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.start_stocktake(uuid,text,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.submit_stocktake(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.complete_stocktake(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_stocktake(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_manager_audit_log(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_audit_event(uuid,text,text,uuid,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_stock_count(uuid,numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_stock_movement(uuid,text,numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_stocktake_count(uuid,uuid,numeric,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_stocktake(uuid,text,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_stocktake(uuid) TO authenticated;
