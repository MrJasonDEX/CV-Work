-- FULL TavernStack rollback for Supabase project jtuujmfivkmwezwsckxm.
-- Destructive: removes all TavernStack tables, policies, triggers and functions.
-- Export any data before running this after the system is in use.

drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists workspace_creator_membership on public.workspaces;

drop function if exists public.handle_new_user();
drop function if exists public.create_workspace(text,text);
drop function if exists private.add_workspace_creator_as_owner();
drop function if exists private.is_workspace_member(uuid);
drop function if exists private.has_workspace_role(uuid,text[]);

drop table if exists public.purchase_order_lines cascade;
drop table if exists public.purchase_orders cascade;
drop table if exists public.checklist_runs cascade;
drop table if exists public.checklist_templates cascade;
drop table if exists public.maintenance_tasks cascade;
drop table if exists public.handover_notes cascade;
drop table if exists public.stocktakes cascade;
drop table if exists public.stock_movements cascade;
drop table if exists public.stock_items cascade;
drop table if exists public.access_requests cascade;
drop table if exists public.workspace_members cascade;
drop table if exists public.workspaces cascade;
drop table if exists public.profiles cascade;

drop schema if exists private cascade;
