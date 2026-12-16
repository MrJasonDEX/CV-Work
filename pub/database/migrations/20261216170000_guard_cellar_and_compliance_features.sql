-- Enforce plan feature flags for cellar and compliance module writes.
do $$
declare t text;
begin
 foreach t in array array['cellar_keg_taps','cellar_keg_changes','cellar_cleaning_schedules','cellar_temperature_logs'] loop
  execute format('drop trigger if exists ts_plan_feature_guard on public.%I',t);
  execute format('create trigger ts_plan_feature_guard before insert or update or delete on public.%I for each row execute function private.enforce_workspace_feature_write(''cellar'')',t);
 end loop;
 drop trigger if exists ts_plan_feature_guard on public.challenge25_refusals;
 create trigger ts_plan_feature_guard before insert or update or delete on public.challenge25_refusals for each row execute function private.enforce_workspace_feature_write('compliance');
end $$;

create or replace function private.enforce_product_allergen_feature_write()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.allergens is distinct from old.allergens and not private.workspace_feature_enabled(new.workspace_id,'compliance') then
  raise exception 'Allergen management is not included in this workspace plan';
 end if;
 return new;
end;
$$;
revoke all on function private.enforce_product_allergen_feature_write() from public,anon,authenticated;
drop trigger if exists ts_product_allergen_feature_guard on public.products;
create trigger ts_product_allergen_feature_guard before update of allergens on public.products for each row execute function private.enforce_product_allergen_feature_write();
