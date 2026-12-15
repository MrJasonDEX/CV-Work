-- 002: role-aware RLS for the existing workspace model. No tables or columns are renamed.
DO $drop$
DECLARE p record;
BEGIN
  FOR p IN SELECT schemaname, tablename, policyname FROM pg_policies
    WHERE schemaname='public' AND tablename = ANY (ARRAY[
      'workspaces','workspace_members','access_requests','usernames','products','suppliers',
      'stock_levels','stock_movements','stock_orders','stock_order_items','ops_shifts',
      'ops_tasks','ops_task_checks','ops_handover_notes','ops_maintenance','ops_events','audit_log'
    ])
  LOOP EXECUTE format('DROP POLICY %I ON %I.%I',p.policyname,p.schemaname,p.tablename); END LOOP;
END $drop$;

CREATE OR REPLACE FUNCTION private.guard_staff_shift_update()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $function$
BEGIN
  IF private.has_workspace_role(OLD.workspace_id,ARRAY['owner','admin','manager']) THEN RETURN NEW; END IF;
  IF NOT private.is_workspace_member(OLD.workspace_id) THEN RAISE EXCEPTION 'Workspace membership required'; END IF;
  IF OLD.status <> 'open' THEN RAISE EXCEPTION 'Only an open shift can be changed by staff'; END IF;
  IF ROW(NEW.id,NEW.workspace_id,NEW.shift_date,NEW.shift_type,NEW.opened_by,NEW.opened_at,NEW.created_at)
     IS DISTINCT FROM ROW(OLD.id,OLD.workspace_id,OLD.shift_date,OLD.shift_type,OLD.opened_by,OLD.opened_at,OLD.created_at)
    THEN RAISE EXCEPTION 'Staff cannot change shift identity or ownership'; END IF;
  IF NEW.status='completed' THEN
    IF NEW.closed_by IS DISTINCT FROM (SELECT auth.uid()) OR NEW.closed_at IS NULL
      THEN RAISE EXCEPTION 'Staff can only close a shift as themselves'; END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.closed_by IS DISTINCT FROM OLD.closed_by OR NEW.closed_at IS DISTINCT FROM OLD.closed_at
    THEN RAISE EXCEPTION 'Invalid staff shift transition';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.guard_staff_task_check_update()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $function$
BEGIN
  IF private.has_workspace_role(OLD.workspace_id,ARRAY['owner','admin','manager']) THEN RETURN NEW; END IF;
  IF NOT private.is_workspace_member(OLD.workspace_id) THEN RAISE EXCEPTION 'Workspace membership required'; END IF;
  IF ROW(NEW.id,NEW.workspace_id,NEW.shift_id,NEW.task_id) IS DISTINCT FROM ROW(OLD.id,OLD.workspace_id,OLD.shift_id,OLD.task_id)
    THEN RAISE EXCEPTION 'Staff cannot move a checklist record'; END IF;
  IF NEW.completed THEN
    IF NEW.completed_by IS DISTINCT FROM (SELECT auth.uid()) OR NEW.completed_at IS NULL
      THEN RAISE EXCEPTION 'Staff can only complete their own checklist items'; END IF;
  ELSIF NEW.completed_by IS NOT NULL OR NEW.completed_at IS NOT NULL
    THEN RAISE EXCEPTION 'Incomplete checklist items cannot retain a completion identity';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS guard_staff_shift_update ON public.ops_shifts;
CREATE TRIGGER guard_staff_shift_update BEFORE UPDATE ON public.ops_shifts
FOR EACH ROW EXECUTE FUNCTION private.guard_staff_shift_update();
DROP TRIGGER IF EXISTS guard_staff_task_check_update ON public.ops_task_checks;
CREATE TRIGGER guard_staff_task_check_update BEFORE UPDATE ON public.ops_task_checks
FOR EACH ROW EXECUTE FUNCTION private.guard_staff_task_check_update();

CREATE POLICY workspaces_member_read ON public.workspaces FOR SELECT TO authenticated USING(private.is_workspace_member(id));
CREATE POLICY workspaces_admin_update ON public.workspaces FOR UPDATE TO authenticated USING(private.has_workspace_role(id,ARRAY['owner','admin'])) WITH CHECK(private.has_workspace_role(id,ARRAY['owner','admin']));
CREATE POLICY workspace_members_scoped_read ON public.workspace_members FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()) OR private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY usernames_admin_read ON public.usernames FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.workspace_members target WHERE target.user_id=usernames.user_id AND private.has_workspace_role(target.workspace_id,ARRAY['owner','admin'])));
CREATE POLICY access_requests_admin_read ON public.access_requests FOR SELECT TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin']));

CREATE POLICY products_member_read ON public.products FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY products_manager_insert ON public.products FOR INSERT TO authenticated WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) AND (supplier_id IS NULL OR EXISTS(SELECT 1 FROM public.suppliers s WHERE s.id=products.supplier_id AND s.workspace_id=products.workspace_id)));
CREATE POLICY products_manager_update ON public.products FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) AND (supplier_id IS NULL OR EXISTS(SELECT 1 FROM public.suppliers s WHERE s.id=products.supplier_id AND s.workspace_id=products.workspace_id)));
CREATE POLICY products_manager_delete ON public.products FOR DELETE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY suppliers_member_read ON public.suppliers FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY suppliers_manager_insert ON public.suppliers FOR INSERT TO authenticated WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY suppliers_manager_update ON public.suppliers FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY suppliers_manager_delete ON public.suppliers FOR DELETE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));

CREATE POLICY stock_levels_member_read ON public.stock_levels FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY stock_movements_member_read ON public.stock_movements FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY stock_orders_member_read ON public.stock_orders FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY stock_orders_manager_insert ON public.stock_orders FOR INSERT TO authenticated WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) AND (supplier_id IS NULL OR EXISTS(SELECT 1 FROM public.suppliers s WHERE s.id=stock_orders.supplier_id AND s.workspace_id=stock_orders.workspace_id)) AND (created_by IS NULL OR created_by=(SELECT auth.uid())));
CREATE POLICY stock_orders_manager_update ON public.stock_orders FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) AND (supplier_id IS NULL OR EXISTS(SELECT 1 FROM public.suppliers s WHERE s.id=stock_orders.supplier_id AND s.workspace_id=stock_orders.workspace_id)));
CREATE POLICY stock_orders_manager_delete ON public.stock_orders FOR DELETE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY stock_order_items_member_read ON public.stock_order_items FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.stock_orders o WHERE o.id=stock_order_items.order_id AND private.is_workspace_member(o.workspace_id)));
CREATE POLICY stock_order_items_manager_insert ON public.stock_order_items FOR INSERT TO authenticated WITH CHECK(EXISTS(SELECT 1 FROM public.stock_orders o JOIN public.products p ON p.id=stock_order_items.product_id AND p.workspace_id=o.workspace_id WHERE o.id=stock_order_items.order_id AND private.has_workspace_role(o.workspace_id,ARRAY['owner','admin','manager'])));
CREATE POLICY stock_order_items_manager_update ON public.stock_order_items FOR UPDATE TO authenticated USING(EXISTS(SELECT 1 FROM public.stock_orders o WHERE o.id=stock_order_items.order_id AND private.has_workspace_role(o.workspace_id,ARRAY['owner','admin','manager']))) WITH CHECK(EXISTS(SELECT 1 FROM public.stock_orders o JOIN public.products p ON p.id=stock_order_items.product_id AND p.workspace_id=o.workspace_id WHERE o.id=stock_order_items.order_id AND private.has_workspace_role(o.workspace_id,ARRAY['owner','admin','manager'])));
CREATE POLICY stock_order_items_manager_delete ON public.stock_order_items FOR DELETE TO authenticated USING(EXISTS(SELECT 1 FROM public.stock_orders o WHERE o.id=stock_order_items.order_id AND private.has_workspace_role(o.workspace_id,ARRAY['owner','admin','manager'])));

CREATE POLICY ops_shifts_member_read ON public.ops_shifts FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY ops_shifts_member_insert ON public.ops_shifts FOR INSERT TO authenticated WITH CHECK(private.is_workspace_member(workspace_id) AND opened_by=(SELECT auth.uid()));
CREATE POLICY ops_shifts_manager_update ON public.ops_shifts FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY ops_shifts_staff_update ON public.ops_shifts FOR UPDATE TO authenticated USING(private.is_workspace_member(workspace_id) AND status='open') WITH CHECK(private.is_workspace_member(workspace_id) AND (closed_by IS NULL OR closed_by=(SELECT auth.uid())));

CREATE POLICY ops_tasks_member_read ON public.ops_tasks FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY ops_tasks_manager_insert ON public.ops_tasks FOR INSERT TO authenticated WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY ops_tasks_manager_update ON public.ops_tasks FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY ops_tasks_manager_delete ON public.ops_tasks FOR DELETE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));

CREATE POLICY ops_task_checks_member_read ON public.ops_task_checks FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY ops_task_checks_manager_insert ON public.ops_task_checks FOR INSERT TO authenticated WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) AND EXISTS(SELECT 1 FROM public.ops_shifts s JOIN public.ops_tasks t ON t.id=ops_task_checks.task_id WHERE s.id=ops_task_checks.shift_id AND s.workspace_id=ops_task_checks.workspace_id AND t.workspace_id=ops_task_checks.workspace_id));
CREATE POLICY ops_task_checks_staff_insert ON public.ops_task_checks FOR INSERT TO authenticated WITH CHECK(private.is_workspace_member(workspace_id) AND ((completed AND completed_by=(SELECT auth.uid())) OR (NOT completed AND completed_by IS NULL)) AND EXISTS(SELECT 1 FROM public.ops_shifts s JOIN public.ops_tasks t ON t.id=ops_task_checks.task_id WHERE s.id=ops_task_checks.shift_id AND s.workspace_id=ops_task_checks.workspace_id AND t.workspace_id=ops_task_checks.workspace_id));
CREATE POLICY ops_task_checks_manager_update ON public.ops_task_checks FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) AND EXISTS(SELECT 1 FROM public.ops_shifts s JOIN public.ops_tasks t ON t.id=ops_task_checks.task_id WHERE s.id=ops_task_checks.shift_id AND s.workspace_id=ops_task_checks.workspace_id AND t.workspace_id=ops_task_checks.workspace_id));
CREATE POLICY ops_task_checks_staff_update ON public.ops_task_checks FOR UPDATE TO authenticated USING(private.is_workspace_member(workspace_id) AND (completed_by=(SELECT auth.uid()) OR (NOT completed AND completed_by IS NULL))) WITH CHECK(private.is_workspace_member(workspace_id) AND ((completed AND completed_by=(SELECT auth.uid())) OR (NOT completed AND completed_by IS NULL)) AND EXISTS(SELECT 1 FROM public.ops_shifts s JOIN public.ops_tasks t ON t.id=ops_task_checks.task_id WHERE s.id=ops_task_checks.shift_id AND s.workspace_id=ops_task_checks.workspace_id AND t.workspace_id=ops_task_checks.workspace_id));

CREATE POLICY ops_handovers_member_read ON public.ops_handover_notes FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY ops_handovers_member_insert ON public.ops_handover_notes FOR INSERT TO authenticated WITH CHECK(private.is_workspace_member(workspace_id) AND created_by=(SELECT auth.uid()));
CREATE POLICY ops_handovers_manager_update ON public.ops_handover_notes FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));

CREATE POLICY ops_maintenance_member_read ON public.ops_maintenance FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY ops_maintenance_member_insert ON public.ops_maintenance FOR INSERT TO authenticated WITH CHECK(private.is_workspace_member(workspace_id) AND reported_by=(SELECT auth.uid()) AND (assigned_to IS NULL OR EXISTS(SELECT 1 FROM public.workspace_members m WHERE m.workspace_id=ops_maintenance.workspace_id AND m.user_id=ops_maintenance.assigned_to)));
CREATE POLICY ops_maintenance_manager_update ON public.ops_maintenance FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) AND (assigned_to IS NULL OR EXISTS(SELECT 1 FROM public.workspace_members m WHERE m.workspace_id=ops_maintenance.workspace_id AND m.user_id=ops_maintenance.assigned_to)));

CREATE POLICY ops_events_member_read ON public.ops_events FOR SELECT TO authenticated USING(private.is_workspace_member(workspace_id));
CREATE POLICY ops_events_manager_insert ON public.ops_events FOR INSERT TO authenticated WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) AND (created_by IS NULL OR created_by=(SELECT auth.uid())));
CREATE POLICY ops_events_manager_update ON public.ops_events FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY ops_events_manager_delete ON public.ops_events FOR DELETE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));

CREATE POLICY audit_log_admin_read ON public.audit_log FOR SELECT TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin']));
