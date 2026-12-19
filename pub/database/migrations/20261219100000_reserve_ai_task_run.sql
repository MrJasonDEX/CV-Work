-- Atomic AI task reservation with a rolling 24-hour per-user, per-workspace limit.
-- Lives in public so PostgREST can call it via supabase-js .rpc(); execute is restricted
-- to service_role so browsers (anon/authenticated) cannot call it directly.
-- Not yet applied to any hosted project.

create or replace function public.reserve_ai_task_run(
  p_workspace_id uuid,
  p_user_id uuid,
  p_task_type text,
  p_provider text,
  p_model text,
  p_input_hash text,
  p_limit integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_run_id uuid;
  v_run_count bigint;
begin
  if p_workspace_id is null or p_user_id is null then
    raise exception 'Workspace and user IDs are required.';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 200 then
    raise exception 'AI task limit must be between 1 and 200.';
  end if;

  if p_task_type is null or p_task_type not in (
    'stock_delivery',
    'product_catalogue',
    'supplier_invoice',
    'rota',
    'compliance_schedule',
    'maintenance_incident',
    'management_report',
    'customer_feedback'
  ) then
    raise exception 'Unsupported AI task type.';
  end if;

  if p_provider is null or p_provider not in ('openai', 'gemini') then
    raise exception 'Unsupported AI provider.';
  end if;

  if p_model is null or pg_catalog.length(p_model) = 0 then
    raise exception 'AI model is required.';
  end if;

  if p_input_hash is null or p_input_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Input hash must be 64 lowercase hexadecimal characters.';
  end if;

  -- Serialise concurrent reservations for the same workspace and user.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_workspace_id::text || ':' || p_user_id::text, 0)
  );

  select pg_catalog.count(*)
    into v_run_count
    from public.workspace_ai_task_runs
   where workspace_id = p_workspace_id
     and user_id = p_user_id
     and created_at >= pg_catalog.now() - interval '24 hours';

  if v_run_count >= p_limit then
    return null;
  end if;

  insert into public.workspace_ai_task_runs (
    workspace_id, user_id, task_type, provider, model, status, input_hash
  )
  values (
    p_workspace_id, p_user_id, p_task_type, p_provider, p_model, 'processing', p_input_hash
  )
  returning id into v_run_id;

  return v_run_id;
end;
$function$;

revoke all on function public.reserve_ai_task_run(uuid, uuid, text, text, text, text, integer) from public;
revoke all on function public.reserve_ai_task_run(uuid, uuid, text, text, text, text, integer) from anon;
revoke all on function public.reserve_ai_task_run(uuid, uuid, text, text, text, text, integer) from authenticated;
grant execute on function public.reserve_ai_task_run(uuid, uuid, text, text, text, text, integer) to service_role;
