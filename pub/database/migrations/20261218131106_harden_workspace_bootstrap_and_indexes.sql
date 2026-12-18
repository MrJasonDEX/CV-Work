-- Applied to Supabase project jtuujmfivkmwezwsckxm on 2026-12-18.
-- Source-controlled copy of the SQL already applied remotely.


drop function public.create_workspace(text,text);

create policy "workspaces_insert_creator"
on public.workspaces for insert to authenticated
with check (created_by = (select auth.uid()));
grant insert on public.workspaces to authenticated;

create or replace function private.add_workspace_creator_as_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role, status)
  values (new.id, new.created_by, 'owner', 'active');
  return new;
end;
$$;
revoke all on function private.add_workspace_creator_as_owner() from public, anon, authenticated;

create trigger workspace_creator_membership
after insert on public.workspaces
for each row execute function private.add_workspace_creator_as_owner();

drop policy "members_manage_owner_admin" on public.workspace_members;
create policy "members_bootstrap_creator"
on public.workspace_members for insert to authenticated
with check (
  user_id = (select auth.uid())
  and role = 'owner'
  and exists (
    select 1 from public.workspaces w
    where w.id = workspace_id and w.created_by = (select auth.uid())
  )
);

create policy "members_manage_owner_admin"
on public.workspace_members for insert to authenticated
with check (
  private.has_workspace_role(workspace_id, array['owner','admin'])
  and (role <> 'owner' or private.has_workspace_role(workspace_id, array['owner']))
);

drop policy "stock_items_manage_admins" on public.stock_items;
create policy "stock_items_insert_managers" on public.stock_items for insert to authenticated
with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));
create policy "stock_items_update_managers" on public.stock_items for update to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','manager']))
with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));
create policy "stock_items_delete_managers" on public.stock_items for delete to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','manager']));

drop policy "checklist_templates_manage_managers" on public.checklist_templates;
create policy "checklist_templates_insert_managers" on public.checklist_templates for insert to authenticated
with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));
create policy "checklist_templates_update_managers" on public.checklist_templates for update to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','manager']))
with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));
create policy "checklist_templates_delete_managers" on public.checklist_templates for delete to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','manager']));

drop policy "purchase_orders_manage_managers" on public.purchase_orders;
create policy "purchase_orders_insert_managers" on public.purchase_orders for insert to authenticated
with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));
create policy "purchase_orders_update_managers" on public.purchase_orders for update to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','manager']))
with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));
create policy "purchase_orders_delete_managers" on public.purchase_orders for delete to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','manager']));

drop policy "purchase_order_lines_manage_managers" on public.purchase_order_lines;
create policy "purchase_order_lines_insert_managers" on public.purchase_order_lines for insert to authenticated
with check (
  exists (select 1 from public.purchase_orders po where po.id = purchase_order_id and private.has_workspace_role(po.workspace_id, array['owner','admin','manager']))
);
create policy "purchase_order_lines_update_managers" on public.purchase_order_lines for update to authenticated
using (
  exists (select 1 from public.purchase_orders po where po.id = purchase_order_id and private.has_workspace_role(po.workspace_id, array['owner','admin','manager']))
)
with check (
  exists (select 1 from public.purchase_orders po where po.id = purchase_order_id and private.has_workspace_role(po.workspace_id, array['owner','admin','manager']))
);
create policy "purchase_order_lines_delete_managers" on public.purchase_order_lines for delete to authenticated
using (
  exists (select 1 from public.purchase_orders po where po.id = purchase_order_id and private.has_workspace_role(po.workspace_id, array['owner','admin','manager']))
);

create index access_requests_user_id_idx on public.access_requests(user_id);
create index access_requests_reviewed_by_idx on public.access_requests(reviewed_by);
create index checklist_runs_template_id_idx on public.checklist_runs(template_id);
create index checklist_runs_completed_by_idx on public.checklist_runs(completed_by);
create index checklist_templates_created_by_idx on public.checklist_templates(created_by);
create index handover_notes_created_by_idx on public.handover_notes(created_by);
create index handover_notes_assigned_to_idx on public.handover_notes(assigned_to);
create index maintenance_tasks_assigned_to_idx on public.maintenance_tasks(assigned_to);
create index maintenance_tasks_reported_by_idx on public.maintenance_tasks(reported_by);
create index purchase_order_lines_order_id_idx on public.purchase_order_lines(purchase_order_id);
create index purchase_order_lines_stock_item_idx on public.purchase_order_lines(stock_item_id);
create index purchase_orders_created_by_idx on public.purchase_orders(created_by);
create index stock_items_created_by_idx on public.stock_items(created_by);
create index stock_movements_created_by_idx on public.stock_movements(created_by);
create index stock_movements_item_id_idx on public.stock_movements(stock_item_id);
create index workspace_members_user_id_idx on public.workspace_members(user_id);
create index workspaces_created_by_idx on public.workspaces(created_by);

