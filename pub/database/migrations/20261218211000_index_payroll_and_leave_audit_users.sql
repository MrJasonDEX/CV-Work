create index if not exists staff_pay_rates_user_id_idx on public.staff_pay_rates(user_id);
create index if not exists staff_pay_rates_created_by_idx on public.staff_pay_rates(created_by);
create index if not exists workspace_labour_settings_updated_by_idx on public.workspace_labour_settings(updated_by);
create index if not exists staff_leave_requests_reviewed_by_idx on public.staff_leave_requests(reviewed_by);