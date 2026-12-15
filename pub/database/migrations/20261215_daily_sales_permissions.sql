drop policy if exists "members access daily sales" on public.daily_sales;
drop policy if exists daily_sales_read on public.daily_sales;
create policy daily_sales_read on public.daily_sales for select to authenticated using(
 private.is_member(workspace_id) and (recorded_by=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager']))
);
drop policy if exists daily_sales_insert on public.daily_sales;
create policy daily_sales_insert on public.daily_sales for insert to authenticated with check(
 private.is_member(workspace_id) and recorded_by=(select auth.uid())
);
drop policy if exists daily_sales_update on public.daily_sales;
create policy daily_sales_update on public.daily_sales for update to authenticated
 using(private.is_member(workspace_id) and (recorded_by=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager'])))
 with check(private.is_member(workspace_id) and (recorded_by=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager'])));
drop policy if exists daily_sales_delete on public.daily_sales;
create policy daily_sales_delete on public.daily_sales for delete to authenticated using(private.has_role(workspace_id,array['owner','admin','manager']));
