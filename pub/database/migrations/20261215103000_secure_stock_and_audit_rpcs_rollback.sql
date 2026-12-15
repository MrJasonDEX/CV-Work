-- Rollback 003: restore the original stock RPC behaviour and remove controlled audit RPCs.
DROP TRIGGER IF EXISTS audit_log_no_truncate ON public.audit_log;
DROP TRIGGER IF EXISTS audit_log_no_row_mutation ON public.audit_log;
DROP FUNCTION IF EXISTS private.reject_audit_log_mutation();
DROP FUNCTION IF EXISTS public.get_manager_audit_log(uuid);
DROP FUNCTION IF EXISTS public.record_audit_event(uuid,text,text,uuid,jsonb);

CREATE OR REPLACE FUNCTION public.record_stock_count(p_product_id uuid,p_counted_quantity numeric,p_note text DEFAULT NULL)
RETURNS numeric LANGUAGE plpgsql SET search_path=''
AS $function$
DECLARE v_workspace_id uuid; v_old_quantity numeric(12,3); v_delta numeric(12,3);
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_counted_quantity<0 THEN RAISE EXCEPTION 'Count cannot be negative'; END IF;
 SELECT p.workspace_id INTO v_workspace_id FROM public.products p WHERE p.id=p_product_id AND p.active=true;
 IF v_workspace_id IS NULL THEN RAISE EXCEPTION 'Product not found or inactive'; END IF;
 SELECT sl.quantity INTO v_old_quantity FROM public.stock_levels sl WHERE sl.product_id=p_product_id AND sl.workspace_id=v_workspace_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Stock level not found'; END IF;
 v_delta:=p_counted_quantity-v_old_quantity;
 UPDATE public.stock_levels SET quantity=p_counted_quantity,counted_at=now(),updated_at=now() WHERE product_id=p_product_id AND workspace_id=v_workspace_id;
 IF v_delta<>0 THEN INSERT INTO public.stock_movements(workspace_id,product_id,movement_type,quantity_delta,note,created_by) VALUES(v_workspace_id,p_product_id,'count',v_delta,p_note,(SELECT auth.uid())); END IF;
 RETURN p_counted_quantity;
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_stock_movement(p_product_id uuid,p_movement_type text,p_quantity_delta numeric,p_note text DEFAULT NULL)
RETURNS numeric LANGUAGE plpgsql SET search_path=''
AS $function$
DECLARE v_workspace_id uuid; v_new_quantity numeric(12,3);
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_movement_type NOT IN ('delivery','usage','adjustment') THEN RAISE EXCEPTION 'Invalid movement type'; END IF;
 IF p_quantity_delta=0 THEN RAISE EXCEPTION 'Quantity change cannot be zero'; END IF;
 SELECT p.workspace_id INTO v_workspace_id FROM public.products p WHERE p.id=p_product_id AND p.active=true;
 IF v_workspace_id IS NULL THEN RAISE EXCEPTION 'Product not found or inactive'; END IF;
 UPDATE public.stock_levels SET quantity=quantity+p_quantity_delta,updated_at=now() WHERE product_id=p_product_id AND workspace_id=v_workspace_id AND quantity+p_quantity_delta>=0 RETURNING quantity INTO v_new_quantity;
 IF NOT FOUND THEN RAISE EXCEPTION 'Stock level missing or change would make stock negative'; END IF;
 INSERT INTO public.stock_movements(workspace_id,product_id,movement_type,quantity_delta,note,created_by) VALUES(v_workspace_id,p_product_id,p_movement_type,p_quantity_delta,p_note,(SELECT auth.uid()));
 RETURN v_new_quantity;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_stock_count(uuid,numeric,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.record_stock_movement(uuid,text,numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_stock_count(uuid,numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_stock_movement(uuid,text,numeric,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_signup(uuid,text,text) TO authenticated;
