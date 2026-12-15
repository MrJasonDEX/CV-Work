-- Rollback 009: restore the prior DML grants (RLS policies remain in place).
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.product_pricing,public.sales_imports,public.sales_lines,public.sales_name_aliases TO authenticated;
