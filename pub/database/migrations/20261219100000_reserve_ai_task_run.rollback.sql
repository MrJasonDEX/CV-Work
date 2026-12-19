-- Removes only the reservation function. Does not touch workspace_ai_task_runs or its data.
drop function if exists public.reserve_ai_task_run(uuid, uuid, text, text, text, text, integer);
