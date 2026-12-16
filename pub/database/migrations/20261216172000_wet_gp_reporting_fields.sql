-- Add wet sales and wet cost-of-sales inputs for net-of-VAT GP reporting.
alter table public.daily_sales add column if not exists wet_sales_ex_vat numeric(12,2) not null default 0 check(wet_sales_ex_vat>=0);
alter table public.daily_sales add column if not exists wet_cost_of_sales_ex_vat numeric(12,2) not null default 0 check(wet_cost_of_sales_ex_vat>=0);
