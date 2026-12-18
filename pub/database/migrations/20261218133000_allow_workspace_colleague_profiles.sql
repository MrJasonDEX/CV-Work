-- Allow active workspace members to see colleagues' display names.
-- No email, auth metadata or private account details are exposed.
drop policy if exists profiles_select_workspace_colleagues on public.profiles;
create policy profiles_select_workspace_colleagues
on public.profiles
for select
to authenticated
using (
  exists (
    select 1
    from public.workspace_members wm
    where wm.user_id = profiles.id
      and private.is_workspace_member(wm.workspace_id)
  )
);
