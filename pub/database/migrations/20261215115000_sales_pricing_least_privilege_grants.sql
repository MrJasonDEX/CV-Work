-- 009: least-privilege DML grants for sales/pricing; RLS policies restrict these to management.
REVOKE ALL ON TABLE public.product_pricing,public.sales_imports,public.sales_lines,public.sales_name_aliases FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.product_pricing,public.sales_imports,public.sales_lines,public.sales_name_aliases TO authenticated;
