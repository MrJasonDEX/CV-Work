create table if not exists public.staff_pay_rates (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 hourly_rate numeric(10,2) not null check(hourly_rate >= 0 and hourly_rate <= 1000),
 effective_from date not null default current_date,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 unique(workspace_id,user_id,effective_from)
);
create index if not exists staff_pay_rates_workspace_user_effective_idx on public.staff_pay_rates(workspace_id,user_id,effective_from desc);
alter table public.staff_pay_rates enable row level security;
grant select,insert,update,delete on public.staff_pay_rates to authenticated;
create policy staff_pay_rates_manager_access on public.staff_pay_rates for all to authenticated using(private.has_workspace_role(workspace_id,array['owner','admin','manager'])) with check(private.has_workspace_role(workspace_id,array['owner','admin','manager']));
create table if not exists public.workspace_labour_settings (
 workspace_id uuid primary key references public.workspaces(id) on delete cascade,
 weekly_overtime_after_hours numeric(5,2) not null default 40 check(weekly_overtime_after_hours between 1 and 168),
 overtime_multiplier numeric(4,2) not null default 1.5 check(overtime_multiplier between 1 and 5),
 updated_by uuid references auth.users(id),
 updated_at timestamptz not null default now()
);
alter table public.workspace_labour_settings enable row level security;
grant select,insert,update on public.workspace_labour_settings to authenticated;
create policy workspace_labour_settings_manager_access on public.workspace_labour_settings for all to authenticated using(private.has_workspace_role(workspace_id,array['owner','admin','manager'])) with check(private.has_workspace_role(workspace_id,array['owner','admin','manager']));