drop policy if exists product_ideas_read on public.product_ideas;
create policy product_ideas_read on public.product_ideas for select to authenticated using(private.is_platform_admin() or private.is_member(workspace_id));
drop policy if exists product_updates_admin on public.product_updates;
drop policy if exists product_updates_insert_admin on public.product_updates;
create policy product_updates_insert_admin on public.product_updates for insert to authenticated with check(private.is_platform_admin());
drop policy if exists product_updates_update_admin on public.product_updates;
create policy product_updates_update_admin on public.product_updates for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
drop policy if exists product_updates_delete_admin on public.product_updates;
create policy product_updates_delete_admin on public.product_updates for delete to authenticated using(private.is_platform_admin());