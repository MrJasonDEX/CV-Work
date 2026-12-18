-- Let venue managers see display names for people requesting access.
-- The only profile field the client reads is display_name.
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
  or exists (
    select 1
    from public.access_requests ar
    where ar.user_id = profiles.id
      and ar.status = 'pending'
      and private.has_workspace_role(ar.workspace_id, ARRAY['owner','admin','manager'])
  )
);
