-- Applied to Supabase project jtuujmfivkmwezwsckxm on 2026-12-18.
-- Source-controlled copy of the SQL already applied remotely.


drop policy "members_update_owner_admin" on public.workspace_members;
create policy "members_update_owner_admin"
on public.workspace_members for update to authenticated
using (
  private.has_workspace_role(workspace_id, array['owner'])
  or (
    private.has_workspace_role(workspace_id, array['admin'])
    and role not in ('owner','admin')
  )
)
with check (
  private.has_workspace_role(workspace_id, array['owner'])
  or (
    private.has_workspace_role(workspace_id, array['admin'])
    and role not in ('owner','admin')
  )
);

drop policy "members_remove_owner_admin" on public.workspace_members;
create policy "members_remove_owner_admin"
on public.workspace_members for delete to authenticated
using (
  user_id <> (select auth.uid())
  and (
    private.has_workspace_role(workspace_id, array['owner'])
    or (
      private.has_workspace_role(workspace_id, array['admin'])
      and role not in ('owner','admin')
    )
  )
);

