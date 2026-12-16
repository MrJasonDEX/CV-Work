-- Enforce composite workspace/venue/product relationships for new module records.
create unique index if not exists venues_workspace_id_id_uidx on public.venues(workspace_id,id);
create unique index if not exists products_workspace_id_id_uidx on public.products(workspace_id,id);
create unique index if not exists shifts_workspace_id_id_uidx on public.shifts(workspace_id,id);
create unique index if not exists cellar_keg_taps_workspace_venue_id_uidx on public.cellar_keg_taps(workspace_id,venue_id,id);
create unique index if not exists staff_training_modules_workspace_id_uidx on public.staff_training_modules(workspace_id,id);
create unique index if not exists shift_tip_pools_workspace_id_uidx on public.shift_tip_pools(workspace_id,id);

do $$
begin
 if not exists(select 1 from pg_constraint where conname='cellar_keg_taps_venue_scope_fkey') then alter table public.cellar_keg_taps add constraint cellar_keg_taps_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='cellar_keg_taps_product_scope_fkey') then alter table public.cellar_keg_taps add constraint cellar_keg_taps_product_scope_fkey foreign key(workspace_id,product_id) references public.products(workspace_id,id); end if;
 if not exists(select 1 from pg_constraint where conname='cellar_keg_changes_venue_scope_fkey') then alter table public.cellar_keg_changes add constraint cellar_keg_changes_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='cellar_keg_changes_tap_scope_fkey') then alter table public.cellar_keg_changes add constraint cellar_keg_changes_tap_scope_fkey foreign key(workspace_id,venue_id,tap_id) references public.cellar_keg_taps(workspace_id,venue_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='cellar_keg_changes_product_scope_fkey') then alter table public.cellar_keg_changes add constraint cellar_keg_changes_product_scope_fkey foreign key(workspace_id,product_id) references public.products(workspace_id,id); end if;
 if not exists(select 1 from pg_constraint where conname='cellar_cleaning_venue_scope_fkey') then alter table public.cellar_cleaning_schedules add constraint cellar_cleaning_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='cellar_temperature_venue_scope_fkey') then alter table public.cellar_temperature_logs add constraint cellar_temperature_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='training_modules_venue_scope_fkey') then alter table public.staff_training_modules add constraint training_modules_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='training_completions_venue_scope_fkey') then alter table public.staff_training_completions add constraint training_completions_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='training_completions_module_scope_fkey') then alter table public.staff_training_completions add constraint training_completions_module_scope_fkey foreign key(workspace_id,module_id) references public.staff_training_modules(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='tip_pools_venue_scope_fkey') then alter table public.shift_tip_pools add constraint tip_pools_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='tip_pools_shift_scope_fkey') then alter table public.shift_tip_pools add constraint tip_pools_shift_scope_fkey foreign key(workspace_id,shift_id) references public.shifts(workspace_id,id); end if;
 if not exists(select 1 from pg_constraint where conname='tip_allocations_pool_scope_fkey') then alter table public.shift_tip_allocations add constraint tip_allocations_pool_scope_fkey foreign key(workspace_id,pool_id) references public.shift_tip_pools(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='staff_drink_allowances_venue_scope_fkey') then alter table public.staff_drink_allowances add constraint staff_drink_allowances_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='staff_drink_allowances_product_scope_fkey') then alter table public.staff_drink_allowances add constraint staff_drink_allowances_product_scope_fkey foreign key(workspace_id,product_id) references public.products(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='staff_drink_logs_venue_scope_fkey') then alter table public.staff_drink_logs add constraint staff_drink_logs_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade; end if;
 if not exists(select 1 from pg_constraint where conname='staff_drink_logs_product_scope_fkey') then alter table public.staff_drink_logs add constraint staff_drink_logs_product_scope_fkey foreign key(workspace_id,product_id) references public.products(workspace_id,id); end if;
 if not exists(select 1 from pg_constraint where conname='challenge25_refusals_venue_scope_fkey') then alter table public.challenge25_refusals add constraint challenge25_refusals_venue_scope_fkey foreign key(workspace_id,venue_id) references public.venues(workspace_id,id) on delete cascade; end if;
end $$;

drop policy if exists shift_tip_allocations_manage on public.shift_tip_allocations;
create policy shift_tip_allocations_manage on public.shift_tip_allocations for all to authenticated
using(private.has_role(workspace_id,array['owner','manager']::text[]))
with check(private.has_role(workspace_id,array['owner','manager']::text[]) and exists(select 1 from public.workspace_members wm where wm.workspace_id=shift_tip_allocations.workspace_id and wm.user_id=shift_tip_allocations.user_id));

drop policy if exists staff_training_completions_update on public.staff_training_completions;
create policy staff_training_completions_update on public.staff_training_completions for update to authenticated
using(private.has_role(workspace_id,array['owner','manager']::text[]) or (private.is_member(workspace_id) and user_id=(select auth.uid())))
with check((private.has_role(workspace_id,array['owner','manager']::text[]) and exists(select 1 from public.workspace_members wm where wm.workspace_id=staff_training_completions.workspace_id and wm.user_id=staff_training_completions.user_id)) or (private.is_member(workspace_id) and user_id=(select auth.uid()) and status in ('pending','submitted')));

create or replace function public.record_staff_drink(p_venue_id uuid,p_product_id uuid,p_quantity numeric,p_notes text default null)
returns uuid language plpgsql security invoker set search_path=''
as $$
declare v_workspace uuid;v_product_workspace uuid;v_limit numeric;v_used numeric;v_id uuid;v_timezone text;v_trading_date date;
begin
 if auth.uid() is null then raise exception 'Sign in to record a staff drink'; end if;
 if p_quantity is null or p_quantity<=0 then raise exception 'Enter a valid quantity'; end if;
 select workspace_id,coalesce(nullif(timezone,''),'Europe/London') into v_workspace,v_timezone from public.venues where id=p_venue_id and active=true;
 if v_workspace is null or not private.is_member(v_workspace) then raise exception 'Venue not found or access denied'; end if;
 select workspace_id into v_product_workspace from public.products where id=p_product_id and active=true;
 if v_product_workspace is distinct from v_workspace then raise exception 'Product does not belong to this venue workspace'; end if;
 v_trading_date:=(now() at time zone v_timezone)::date;
 select quantity_per_day into v_limit from public.staff_drink_allowances where workspace_id=v_workspace and venue_id=p_venue_id and product_id=p_product_id and active=true;
 if v_limit is null then raise exception 'No staff drink allowance is configured for this product'; end if;
 select coalesce(sum(quantity),0) into v_used from public.staff_drink_logs where workspace_id=v_workspace and venue_id=p_venue_id and user_id=auth.uid() and product_id=p_product_id and trading_date=v_trading_date;
 if v_used+p_quantity>v_limit then raise exception 'This would exceed your daily staff drink allowance of %',v_limit; end if;
 perform public.record_stock_movement(p_product_id,p_venue_id,'staff_drink',-p_quantity,'Staff drink: '||coalesce(p_notes,''));
 insert into public.staff_drink_logs(workspace_id,venue_id,user_id,product_id,quantity,trading_date,notes) values(v_workspace,p_venue_id,auth.uid(),p_product_id,p_quantity,v_trading_date,nullif(trim(coalesce(p_notes,'')),'')) returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.record_staff_drink(uuid,uuid,numeric,text) from public,anon;
grant execute on function public.record_staff_drink(uuid,uuid,numeric,text) to authenticated;
