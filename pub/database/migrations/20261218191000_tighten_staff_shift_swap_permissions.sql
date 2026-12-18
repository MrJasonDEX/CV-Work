drop policy if exists staff_shift_swap_update_participants_or_managers on public.staff_shift_swap_requests;
create policy staff_shift_swap_update_participants_or_managers on public.staff_shift_swap_requests for update to authenticated
using (requester_user_id=(select auth.uid()) or target_user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager']))
with check (
 (status='accepted' and (target_user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager'])))
 or (status in ('approved','rejected') and private.has_workspace_role(workspace_id,array['owner','admin','manager']))
 or (status='cancelled' and (requester_user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager'])))
 or (status='pending' and (requester_user_id=(select auth.uid()) or private.has_workspace_role(workspace_id,array['owner','admin','manager'])))
);
drop policy if exists staff_shift_swap_insert_own on public.staff_shift_swap_requests;
create policy staff_shift_swap_insert_own on public.staff_shift_swap_requests for insert to authenticated with check (
 requester_user_id=(select auth.uid())
 and exists(select 1 from public.staff_shifts s where s.id=staff_shift_swap_requests.shift_id and s.workspace_id=staff_shift_swap_requests.workspace_id and s.staff_user_id=(select auth.uid()) and s.status='scheduled')
 and (target_user_id is null or exists(select 1 from public.workspace_members wm where wm.workspace_id=staff_shift_swap_requests.workspace_id and wm.user_id=staff_shift_swap_requests.target_user_id and wm.status='active'))
 and private.is_workspace_member(workspace_id)
);