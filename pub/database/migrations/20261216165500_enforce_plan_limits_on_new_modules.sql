-- Apply the existing subscription write guard to newly added module tables and permit manager allergen edits.
grant update(allergens) on public.recipes to authenticated;
drop policy if exists recipes_manager_update on public.recipes;
create policy recipes_manager_update on public.recipes for update to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));

do $$
declare t text;
begin
 foreach t in array array[
  'cellar_keg_taps','cellar_keg_changes','cellar_cleaning_schedules','cellar_temperature_logs',
  'staff_training_modules','staff_training_completions','shift_tip_pools','shift_tip_allocations',
  'challenge25_refusals','notification_reads'
 ] loop
  execute format('drop trigger if exists aaa_workspace_subscription_guard on public.%I',t);
  execute format('create trigger aaa_workspace_subscription_guard before insert or update or delete on public.%I for each row execute function private.enforce_workspace_subscription_write()',t);
 end loop;
end $$;
