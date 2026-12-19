alter table public.subscription_plans add column if not exists stripe_product_id text;
alter table public.subscription_plans add column if not exists stripe_price_id text;
create unique index if not exists subscription_plans_stripe_price_id_uidx on public.subscription_plans(stripe_price_id) where stripe_price_id is not null;
create table if not exists public.stripe_webhook_events(event_id text primary key,event_type text not null,received_at timestamptz not null default now());
alter table public.stripe_webhook_events enable row level security;
revoke all on public.stripe_webhook_events from anon,authenticated;
grant all on public.stripe_webhook_events to service_role;