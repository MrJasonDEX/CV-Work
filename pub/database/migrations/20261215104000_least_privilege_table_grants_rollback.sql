-- Rollback 004: restore the pre-hardening broad table grants.
GRANT ALL PRIVILEGES ON TABLE public.workspaces,public.workspace_members,public.access_requests,public.products,public.suppliers,public.stock_levels,public.stock_movements,public.stock_orders,public.stock_order_items,public.ops_shifts,public.ops_tasks,public.ops_task_checks,public.ops_handover_notes,public.ops_maintenance,public.ops_events,public.audit_log TO authenticated;
GRANT SELECT ON TABLE public.usernames TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.ops_events,public.ops_handover_notes,public.ops_maintenance,public.ops_shifts,public.ops_task_checks,public.ops_tasks,public.products,public.stock_levels,public.stock_movements,public.stock_order_items,public.stock_orders,public.suppliers,public.workspace_members,public.workspaces TO anon;
GRANT ALL PRIVILEGES ON TABLE public.audit_log TO service_role;
