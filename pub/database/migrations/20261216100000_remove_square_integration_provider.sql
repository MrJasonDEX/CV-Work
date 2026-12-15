-- TavernStack provider policy: Square is intentionally not supported.
-- The live project was checked before applying this constraint; no Square connections existed.
alter table public.integration_connections
  drop constraint if exists integration_connections_provider_check;
alter table public.integration_connections
  add constraint integration_connections_provider_check
  check (provider in ('xero','quickbooks','epos_now','google_workspace','eventbrite','deputy'));
