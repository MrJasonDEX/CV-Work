-- Rollback 005: restore the original PUBLIC execute grants on trigger functions.
GRANT EXECUTE ON FUNCTION private.guard_staff_shift_update() TO PUBLIC;
GRANT EXECUTE ON FUNCTION private.guard_staff_task_check_update() TO PUBLIC;
