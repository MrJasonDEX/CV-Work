DROP POLICY IF EXISTS ops_shifts_manager_update ON public.ops_shifts;
DROP POLICY IF EXISTS ops_shifts_staff_update ON public.ops_shifts;
CREATE POLICY ops_shifts_update_scoped ON public.ops_shifts FOR UPDATE TO authenticated
USING (private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) OR (private.is_workspace_member(workspace_id) AND status='open'))
WITH CHECK (private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) OR (private.is_workspace_member(workspace_id) AND (closed_by IS NULL OR closed_by=(SELECT auth.uid()))));
DROP POLICY IF EXISTS ops_task_checks_manager_insert ON public.ops_task_checks;
DROP POLICY IF EXISTS ops_task_checks_staff_insert ON public.ops_task_checks;
CREATE POLICY ops_task_checks_insert_scoped ON public.ops_task_checks FOR INSERT TO authenticated
WITH CHECK ((private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) OR (private.is_workspace_member(workspace_id) AND ((completed AND completed_by=(SELECT auth.uid())) OR ((NOT completed) AND completed_by IS NULL)))) AND EXISTS(SELECT 1 FROM public.ops_shifts s JOIN public.ops_tasks t ON t.id=ops_task_checks.task_id WHERE s.id=ops_task_checks.shift_id AND s.workspace_id=ops_task_checks.workspace_id AND t.workspace_id=ops_task_checks.workspace_id));
DROP POLICY IF EXISTS ops_task_checks_manager_update ON public.ops_task_checks;
DROP POLICY IF EXISTS ops_task_checks_staff_update ON public.ops_task_checks;
CREATE POLICY ops_task_checks_update_scoped ON public.ops_task_checks FOR UPDATE TO authenticated
USING (private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) OR (private.is_workspace_member(workspace_id) AND (completed_by=(SELECT auth.uid()) OR ((NOT completed) AND completed_by IS NULL))))
WITH CHECK ((private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']) OR (private.is_workspace_member(workspace_id) AND ((completed AND completed_by=(SELECT auth.uid())) OR ((NOT completed) AND completed_by IS NULL)))) AND EXISTS(SELECT 1 FROM public.ops_shifts s JOIN public.ops_tasks t ON t.id=ops_task_checks.task_id WHERE s.id=ops_task_checks.shift_id AND s.workspace_id=ops_task_checks.workspace_id AND t.workspace_id=ops_task_checks.workspace_id));
DROP POLICY IF EXISTS product_areas_manager_write ON public.product_areas;
CREATE POLICY product_areas_manager_insert ON public.product_areas FOR INSERT TO authenticated WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY product_areas_manager_update ON public.product_areas FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY product_areas_manager_delete ON public.product_areas FOR DELETE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
DROP POLICY IF EXISTS storage_areas_manager_write ON public.storage_areas;
CREATE POLICY storage_areas_manager_insert ON public.storage_areas FOR INSERT TO authenticated WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY storage_areas_manager_update ON public.storage_areas FOR UPDATE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager'])) WITH CHECK(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
CREATE POLICY storage_areas_manager_delete ON public.storage_areas FOR DELETE TO authenticated USING(private.has_workspace_role(workspace_id,ARRAY['owner','admin','manager']));
