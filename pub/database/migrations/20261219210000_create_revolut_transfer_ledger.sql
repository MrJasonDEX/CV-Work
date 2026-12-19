-- Revolut GBP bank-transfer ledger and atomic subscription activation.
create table if not exists public.revolut_transfer_payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  subscription_id uuid not null references public.workspace_subscriptions(id) on delete restrict,
  amount_pence integer not null check (amount_pence > 0),
  currency text not null default 'gbp' check (currency = 'gbp'),
  customer_reference text not null,
  bank_transaction_reference text,
  received_at timestamptz not null default now(),
  period_start timestamptz not null,
  period_end timestamptz not null,
  notes text,
  recorded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  constraint revolut_transfer_period_valid check (period_end > period_start)
);
create index if not exists revolut_transfer_payments_workspace_received_idx
  on public.revolut_transfer_payments(workspace_id, received_at desc);
create unique index if not exists revolut_transfer_payments_bank_reference_uidx
  on public.revolut_transfer_payments(bank_transaction_reference)
  where bank_transaction_reference is not null and length(btrim(bank_transaction_reference)) > 0;
alter table public.revolut_transfer_payments enable row level security;
drop policy if exists "Platform admins can read Revolut transfer payments" on public.revolut_transfer_payments;
create policy "Platform admins can read Revolut transfer payments"
  on public.revolut_transfer_payments for select to authenticated
  using (exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid()) and pa.is_active
  ));
grant select on public.revolut_transfer_payments to authenticated;
revoke all on public.revolut_transfer_payments from anon, authenticated;
grant select on public.revolut_transfer_payments to authenticated;

create or replace function public.record_revolut_transfer(
  p_workspace_id uuid,
  p_amount_pence integer,
  p_bank_transaction_reference text,
  p_received_at timestamptz,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_notes text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_subscription_id uuid;
  v_payment_id uuid;
  v_customer_reference text;
begin
  if v_actor is null or not exists (
    select 1 from public.platform_admins pa
    where pa.user_id = v_actor and pa.is_active
  ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_amount_pence is null or p_amount_pence <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  if p_workspace_id is null or p_received_at is null or p_period_start is null
     or p_period_end is null or p_period_end <= p_period_start then
    raise exception 'invalid_payment_period' using errcode = '22023';
  end if;
  if p_received_at > pg_catalog.now() + interval '1 day' then
    raise exception 'received_at_in_future' using errcode = '22023';
  end if;

  select ws.id into v_subscription_id
  from public.workspace_subscriptions ws
  where ws.workspace_id = p_workspace_id
  for update;
  if v_subscription_id is null then
    raise exception 'subscription_not_found' using errcode = 'P0002';
  end if;

  v_customer_reference := 'TAVERN-' || pg_catalog.upper(
    pg_catalog.right(pg_catalog.replace(p_workspace_id::text, '-', ''), 8)
  );

  insert into public.revolut_transfer_payments (
    workspace_id, subscription_id, amount_pence, currency,
    customer_reference, bank_transaction_reference,
    received_at, period_start, period_end, notes, recorded_by
  ) values (
    p_workspace_id, p_amount_pence, 'gbp',
    v_customer_reference, nullif(pg_catalog.btrim(p_bank_transaction_reference), ''),
    p_received_at, p_period_start, p_period_end,
    nullif(pg_catalog.btrim(p_notes), ''), v_actor
  ) returning id into v_payment_id;

  update public.workspace_subscriptions
  set status = 'active',
      billing_provider = 'manual',
      current_period_start = p_period_start,
      current_period_end = p_period_end,
      cancel_at_period_end = false,
      cancelled_at = null,
      updated_at = pg_catalog.now()
  where id = v_subscription_id;

  insert into public.platform_audit_log (
    actor_user_id, action, entity_type, entity_id, details
  ) values (
    v_actor, 'revolut_transfer_recorded', 'workspace_subscription',
    v_subscription_id::text,
    pg_catalog.jsonb_build_object(
      'payment_id', v_payment_id,
      'workspace_id', p_workspace_id,
      'amount_pence', p_amount_pence,
      'currency', 'gbp',
      'customer_reference', v_customer_reference,
      'bank_transaction_reference', nullif(pg_catalog.btrim(p_bank_transaction_reference), ''),
      'received_at', p_received_at,
      'period_start', p_period_start,
      'period_end', p_period_end
    )
  );

  return v_payment_id;
end;
$$;
revoke all on function public.record_revolut_transfer(uuid, integer, text, timestamptz, timestamptz, timestamptz, text) from public, anon;
grant execute on function public.record_revolut_transfer(uuid, integer, text, timestamptz, timestamptz, timestamptz, text) to authenticated;
