-- Do not activate a subscription period from an expired payment request.
create or replace function public.confirm_revolut_payment(p_request_id uuid, p_admin_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.workspace_payment_requests%rowtype;
begin
  select * into v_request from public.workspace_payment_requests where id = p_request_id for update;
  if not found then raise exception 'Payment request not found'; end if;
  if v_request.status <> 'pending' then raise exception 'Payment request is not pending'; end if;
  if v_request.billing_period_end is not null and v_request.billing_period_end <= now() then
    raise exception 'Payment request period has expired';
  end if;
  update public.workspace_payment_requests
  set status = 'paid', confirmed_by = p_admin_id, paid_at = now(), updated_at = now()
  where id = p_request_id;
  insert into public.workspace_subscriptions (
    workspace_id, plan_id, status, billing_provider, started_at,
    current_period_start, current_period_end, cancel_at_period_end, created_by, updated_at
  ) values (
    v_request.workspace_id, v_request.plan_id, 'active', 'revolut', now(),
    coalesce(v_request.billing_period_start, now()), v_request.billing_period_end,
    false, p_admin_id, now()
  )
  on conflict (workspace_id) do update set
    plan_id = excluded.plan_id, status = 'active', billing_provider = 'revolut',
    current_period_start = excluded.current_period_start, current_period_end = excluded.current_period_end,
    trial_ends_at = null, cancel_at_period_end = false, cancelled_at = null, updated_at = now();
  insert into public.platform_audit_log(actor_user_id, action, entity_type, entity_id, details)
  values (p_admin_id, 'revolut_payment_confirmed', 'workspace_payment_request', p_request_id::text,
    jsonb_build_object('workspace_id', v_request.workspace_id, 'plan_id', v_request.plan_id,
      'amount_pence', v_request.amount_pence, 'currency', v_request.currency,
      'payment_reference', v_request.payment_reference));
  return v_request.workspace_id;
end;
$$;
revoke all on function public.confirm_revolut_payment(uuid, uuid) from public, anon, authenticated;
grant execute on function public.confirm_revolut_payment(uuid, uuid) to service_role;
