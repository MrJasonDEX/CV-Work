-- Revolut Pro bank-transfer billing foundation. Legacy Stripe columns are retained for audit/history only.
alter table public.workspace_subscriptions
  drop constraint if exists workspace_subscriptions_billing_provider_check;
alter table public.workspace_subscriptions
  add constraint workspace_subscriptions_billing_provider_check
  check (billing_provider in ('manual','revolut','stripe'));

create table if not exists public.workspace_payment_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  plan_id uuid references public.subscription_plans(id) on delete set null,
  amount_pence integer not null check (amount_pence >= 0),
  currency text not null default 'gbp' check (currency = 'gbp'),
  payment_reference text not null unique,
  status text not null default 'pending' check (status in ('pending','paid','cancelled','expired')),
  billing_period_start timestamptz,
  billing_period_end timestamptz,
  created_by uuid references auth.users(id),
  confirmed_by uuid references auth.users(id),
  paid_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workspace_payment_requests_workspace_created_idx
  on public.workspace_payment_requests(workspace_id, created_at desc);
create index if not exists workspace_payment_requests_status_created_idx
  on public.workspace_payment_requests(status, created_at desc);
alter table public.workspace_payment_requests enable row level security;
drop policy if exists "Venue billing admins can view payment requests" on public.workspace_payment_requests;
create policy "Venue billing admins can view payment requests"
on public.workspace_payment_requests for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = workspace_payment_requests.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.status = 'active'
      and wm.role in ('owner','admin')
  )
  or exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid()) and pa.is_active
  )
);
drop policy if exists "Platform admins manage payment requests" on public.workspace_payment_requests;
create policy "Platform admins manage payment requests"
on public.workspace_payment_requests for all to authenticated
using (exists (select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active))
with check (exists (select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active));
grant select, insert, update, delete on public.workspace_payment_requests to authenticated;
