-- 003: controlled stock and audit operations. Direct writes are removed by migration 004.
CREATE OR REPLACE FUNCTION public.record_stock_count(p_product_id uuid,p_counted_quantity numeric,p_note text DEFAULT NULL)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_workspace_id uuid; v_old_quantity numeric(12,3); v_delta numeric(12,3); v_actor uuid := (SELECT auth.uid());
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_counted_quantity IS NULL OR p_counted_quantity<0 THEN RAISE EXCEPTION 'Count cannot be negative'; END IF;
 SELECT p.workspace_id INTO v_workspace_id FROM public.products p WHERE p.id=p_product_id AND p.active=true;
 IF v_workspace_id IS NULL THEN RAISE EXCEPTION 'Product not found or inactive'; END IF;
 IF NOT private.is_workspace_member(v_workspace_id) OR NOT private.has_workspace_role(v_workspace_id,ARRAY['owner','admin','manager','staff']) THEN RAISE EXCEPTION 'Workspace membership required to record stock counts'; END IF;
 SELECT sl.quantity INTO v_old_quantity FROM public.stock_levels sl WHERE sl.product_id=p_product_id AND sl.workspace_id=v_workspace_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Stock level not found'; END IF;
 v_delta:=p_counted_quantity-v_old_quantity;
 UPDATE public.stock_levels SET quantity=p_counted_quantity,counted_at=pg_catalog.now(),updated_at=pg_catalog.now() WHERE product_id=p_product_id AND workspace_id=v_workspace_id;
 IF v_delta<>0 THEN INSERT INTO public.stock_movements(workspace_id,product_id,movement_type,quantity_delta,note,created_by) VALUES(v_workspace_id,p_product_id,'count',v_delta,p_note,v_actor); END IF;
 RETURN p_counted_quantity;
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_stock_movement(p_product_id uuid,p_movement_type text,p_quantity_delta numeric,p_note text DEFAULT NULL)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_workspace_id uuid; v_new_quantity numeric(12,3); v_actor uuid := (SELECT auth.uid());
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_movement_type NOT IN ('delivery','usage','wastage','adjustment') THEN RAISE EXCEPTION 'Invalid movement type'; END IF;
 IF p_quantity_delta IS NULL OR p_quantity_delta=0 THEN RAISE EXCEPTION 'Quantity change cannot be zero'; END IF;
 SELECT p.workspace_id INTO v_workspace_id FROM public.products p WHERE p.id=p_product_id AND p.active=true;
 IF v_workspace_id IS NULL THEN RAISE EXCEPTION 'Product not found or inactive'; END IF;
 IF NOT private.is_workspace_member(v_workspace_id) OR NOT private.has_workspace_role(v_workspace_id,ARRAY['owner','admin','manager','staff']) THEN RAISE EXCEPTION 'Workspace membership required to record stock movements'; END IF;
 UPDATE public.stock_levels SET quantity=quantity+p_quantity_delta,updated_at=pg_catalog.now() WHERE product_id=p_product_id AND workspace_id=v_workspace_id AND quantity+p_quantity_delta>=0 RETURNING quantity INTO v_new_quantity;
 IF NOT FOUND THEN RAISE EXCEPTION 'Stock level missing or change would make stock negative'; END IF;
 INSERT INTO public.stock_movements(workspace_id,product_id,movement_type,quantity_delta,note,created_by) VALUES(v_workspace_id,p_product_id,p_movement_type,p_quantity_delta,p_note,v_actor);
 RETURN v_new_quantity;
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_audit_event(p_workspace_id uuid,p_action text,p_entity_type text DEFAULT NULL,p_entity_id uuid DEFAULT NULL,p_details jsonb DEFAULT '{}'::jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_actor uuid := (SELECT auth.uid()); v_id uuid;
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF NOT private.is_workspace_member(p_workspace_id) THEN RAISE EXCEPTION 'Workspace membership required'; END IF;
 IF p_action IS NULL OR pg_catalog.length(pg_catalog.btrim(p_action))=0 OR pg_catalog.length(p_action)>100 THEN RAISE EXCEPTION 'Invalid audit action'; END IF;
 IF p_entity_type IS NOT NULL AND pg_catalog.length(p_entity_type)>80 THEN RAISE EXCEPTION 'Invalid audit entity type'; END IF;
 IF p_details IS NULL OR pg_catalog.jsonb_typeof(p_details)<>'object' OR pg_catalog.pg_column_size(p_details)>8192 THEN RAISE EXCEPTION 'Audit details must be a small JSON object'; END IF;
 INSERT INTO public.audit_log(workspace_id,actor_user_id,action,entity_type,entity_id,details) VALUES(p_workspace_id,v_actor,p_action,p_entity_type,p_entity_id,p_details) RETURNING id INTO v_id;
 RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_manager_audit_log(p_workspace_id uuid)
RETURNS TABLE(id uuid,action text,entity_type text,created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $function$
BEGIN
 IF NOT private.has_workspace_role(p_workspace_id,ARRAY['manager']) THEN RAISE EXCEPTION 'Manager access required'; END IF;
 RETURN QUERY SELECT a.id,a.action,a.entity_type,a.created_at FROM public.audit_log a WHERE a.workspace_id=p_workspace_id ORDER BY a.created_at DESC LIMIT 100;
END;
$function$;

CREATE OR REPLACE FUNCTION private.reject_audit_log_mutation()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $function$ BEGIN RAISE EXCEPTION 'Audit log records are immutable'; END; $function$;
DROP TRIGGER IF EXISTS audit_log_no_row_mutation ON public.audit_log;
CREATE TRIGGER audit_log_no_row_mutation BEFORE UPDATE OR DELETE ON public.audit_log FOR EACH ROW EXECUTE FUNCTION private.reject_audit_log_mutation();
DROP TRIGGER IF EXISTS audit_log_no_truncate ON public.audit_log;
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON public.audit_log FOR EACH STATEMENT EXECUTE FUNCTION private.reject_audit_log_mutation();

REVOKE ALL ON FUNCTION public.record_stock_count(uuid,numeric,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.record_stock_movement(uuid,text,numeric,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.record_audit_event(uuid,text,text,uuid,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_manager_audit_log(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.reject_audit_log_mutation() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_stock_count(uuid,numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_stock_movement(uuid,text,numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_audit_event(uuid,text,text,uuid,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_manager_audit_log(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.reject_audit_log_mutation() TO authenticated,service_role;
REVOKE EXECUTE ON FUNCTION public.admin_review_signup(uuid,text,text) FROM PUBLIC,anon,authenticated;
