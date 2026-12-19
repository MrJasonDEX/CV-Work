drop policy if exists "Deny client access to Stripe webhook events" on public.stripe_webhook_events;
create policy "Deny client access to Stripe webhook events"
on public.stripe_webhook_events for all to anon,authenticated
using (false) with check (false);