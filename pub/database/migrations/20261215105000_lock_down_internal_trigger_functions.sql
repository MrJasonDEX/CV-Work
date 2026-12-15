-- 005: trigger functions are not public RPC endpoints. Trusted service-role writes remain supported.
CREATE OR REPLACE FUNCTION private.guard_staff_shift_update()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $function$
BEGIN
 IF current_user IN ('postgres','service_role') THEN RETURN NEW; END IF;
 IF private.has_workspace_role(OLD.workspace_id,ARRAY['owner','admin','manager']) THEN RETURN NEW; END IF;
 IF NOT private.is_workspace_member(OLD.workspace_id) THEN RAISE EXCEPTION 'Workspace membership required'; END IF;
 IF OLD.status<>'open' THEN RAISE EXCEPTION 'Only an open shift can be changed by staff'; END IF;
 IF ROW(NEW.id,NEW.workspace_id,NEW.shift_date,NEW.shift_type,NEW.opened_by,NEW.opened_at,NEW.created_at) IS DISTINCT FROM ROW(OLD.id,OLD.workspace_id,OLD.shift_date,OLD.shift_type,OLD.opened_by,OLD.opened_at,OLD.created_at) THEN RAISE EXCEPTION 'Staff cannot change shift identity or ownership'; END IF;
 IF NEW.status='completed' THEN
  IF NEW.closed_by IS DISTINCT FROM (SELECT auth.uid()) OR NEW.closed_at IS NULL THEN RAISE EXCEPTION 'Staff can only close a shift as themselves'; END IF;
 ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.closed_by IS DISTINCT FROM OLD.closed_by OR NEW.closed_at IS DISTINCT FROM OLD.closed_at THEN RAISE EXCEPTION 'Invalid staff shift transition';
 END IF;
 RETURN NEW;
END;
$function$;
CREATE OR REPLACE FUNCTION private.guard_staff_task_check_update()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $function$
BEGIN
 IF current_user IN ('postgres','service_role') THEN RETURN NEW; END IF;
 IF private.has_workspace_role(OLD.workspace_id,ARRAY['owner','admin','manager']) THEN RETURN NEW; END IF;
 IF NOT private.is_workspace_member(OLD.workspace_id) THEN RAISE EXCEPTION 'Workspace membership required'; END IF;
 IF ROW(NEW.id,NEW.workspace_id,NEW.shift_id,NEW.task_id) IS DISTINCT FROM ROW(OLD.id,OLD.workspace_id,OLD.shift_id,OLD.task_id) THEN RAISE EXCEPTION 'Staff cannot move a checklist record'; END IF;
 IF NEW.completed THEN
  IF NEW.completed_by IS DISTINCT FROM (SELECT auth.uid()) OR NEW.completed_at IS NULL THEN RAISE EXCEPTION 'Staff can only complete their own checklist items'; END IF;
 ELSIF NEW.completed_by IS NOT NULL OR NEW.completed_at IS NOT NULL THEN RAISE EXCEPTION 'Incomplete checklist items cannot retain a completion identity';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.guard_staff_shift_update() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.guard_staff_task_check_update() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.guard_staff_shift_update() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.guard_staff_task_check_update() TO authenticated,service_role;
