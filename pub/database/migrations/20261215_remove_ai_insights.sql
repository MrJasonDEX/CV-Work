-- Retire TavernStack Insights and remove its request-usage tracking table.
drop table if exists public.ai_usage_events cascade;
