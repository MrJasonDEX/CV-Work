-- Rollback DNS Control initial data model
drop table if exists public.dns_query_logs cascade;
drop table if exists public.dns_domain_rules cascade;
drop table if exists public.dns_devices cascade;
drop table if exists public.dns_profiles cascade;
