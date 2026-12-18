-- Rollback for 20261218210000_create_payroll_labour_management.sql
-- This removes labour settings and all configured pay-rate history.
-- Run only when intentionally removing the payroll/labour feature.

drop policy if exists staff_pay_rates_manager_access on public.staff_pay_rates;
drop policy if exists workspace_labour_settings_manager_access on public.workspace_labour_settings;

drop table if exists public.workspace_labour_settings;
drop table if exists public.staff_pay_rates;
