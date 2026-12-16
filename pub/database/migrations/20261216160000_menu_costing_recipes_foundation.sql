alter table public.products add column if not exists content_quantity numeric(14,4);
alter table public.products add column if not exists content_unit text check(content_unit is null or content_unit in ('ml','g','each'));

update public.subscription_plans set features=coalesce(features,'{}'::jsonb)||jsonb_build_object('menu_costing',code in ('professional','enterprise'));

create table if not exists public.recipes (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete set null,
 name text not null,
 category text not null default 'Drinks',
 recipe_type text not null default 'drink' check(recipe_type in ('drink','cocktail','dish','sub_recipe')),
 yield_quantity numeric(12,4) not null default 1 check(yield_quantity>0),
 yield_unit text not null default 'each' check(yield_unit in ('ml','cl','l','g','kg','each','pint','measure')),
 selling_price_inc_vat numeric(12,4) not null default 0 check(selling_price_inc_vat>=0),
 vat_rate_percent numeric(5,2) not null default 20 check(vat_rate_percent>=0 and vat_rate_percent<=100),
 target_gp_percent numeric(5,2) not null default 70 check(target_gp_percent>=0 and target_gp_percent<100),
 active boolean not null default true,
 notes text,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists recipes_workspace_active_idx on public.recipes(workspace_id,active,recipe_type,name);

create table if not exists public.recipe_ingredients (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 recipe_id uuid not null references public.recipes(id) on delete cascade,
 product_id uuid references public.products(id) on delete restrict,
 sub_recipe_id uuid references public.recipes(id) on delete restrict,
 quantity numeric(14,4) not null check(quantity>0),
 unit text not null check(unit in ('ml','cl','l','g','kg','each','pint','measure')),
 sort_order integer not null default 0,
 notes text,
 created_at timestamptz not null default now(),
 check ((product_id is not null and sub_recipe_id is null) or (product_id is null and sub_recipe_id is not null))
);
create index if not exists recipe_ingredients_recipe_idx on public.recipe_ingredients(workspace_id,recipe_id,sort_order);
create index if not exists recipe_ingredients_product_idx on public.recipe_ingredients(workspace_id,product_id) where product_id is not null;

create table if not exists public.recipe_settings (
 workspace_id uuid primary key references public.workspaces(id) on delete cascade,
 price_rise_threshold_percent numeric(5,2) not null default 5 check(price_rise_threshold_percent>0 and price_rise_threshold_percent<=100),
 rounding_increment numeric(5,2) not null default 0.05 check(rounding_increment in (0.05,0.10)),
 default_measure_ml numeric(8,2) not null default 25 check(default_measure_ml>0 and default_measure_ml<=100),
 updated_by uuid references auth.users(id),
 updated_at timestamptz not null default now()
);

create table if not exists public.recipe_cost_snapshots (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 recipe_id uuid not null references public.recipes(id) on delete cascade,
 total_cost numeric(14,4),
 cost_per_portion numeric(14,4),
 gp_percent numeric(7,3),
 missing_ingredients jsonb not null default '[]'::jsonb,
 calculated_at timestamptz not null default now(),
 primary key(workspace_id,recipe_id)
);

create table if not exists public.recipe_price_alerts (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 recipe_id uuid not null references public.recipes(id) on delete cascade,
 product_id uuid references public.products(id) on delete set null,
 old_cost numeric(14,4) not null,
 new_cost numeric(14,4) not null,
 old_gp_percent numeric(7,3),
 new_gp_percent numeric(7,3),
 threshold_percent numeric(5,2) not null,
 status text not null default 'pending' check(status in ('pending','acknowledged','dismissed')),
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 resolved_by uuid references auth.users(id),
 resolved_at timestamptz
);
create index if not exists recipe_price_alerts_workspace_status_idx on public.recipe_price_alerts(workspace_id,status,created_at desc);

do $$
declare t text;
begin
 foreach t in array array['recipes','recipe_ingredients','recipe_settings','recipe_cost_snapshots','recipe_price_alerts'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
 end loop;
end $$;

grant select on public.recipes,public.recipe_ingredients to authenticated;
grant select,insert,update on public.recipe_settings to authenticated;
grant select,insert,update on public.recipe_cost_snapshots to authenticated;
grant select,insert,update on public.recipe_price_alerts to authenticated;

drop policy if exists recipes_read on public.recipes;
create policy recipes_read on public.recipes for select to authenticated using(private.has_role(workspace_id,array['owner','manager','staff']::text[]));
drop policy if exists recipe_ingredients_read on public.recipe_ingredients;
create policy recipe_ingredients_read on public.recipe_ingredients for select to authenticated using(private.has_role(workspace_id,array['owner','manager','staff']::text[]));
drop policy if exists recipe_settings_manage on public.recipe_settings;
create policy recipe_settings_manage on public.recipe_settings for all to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));
drop policy if exists recipe_cost_snapshots_manage on public.recipe_cost_snapshots;
create policy recipe_cost_snapshots_manage on public.recipe_cost_snapshots for all to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));
drop policy if exists recipe_price_alerts_manage on public.recipe_price_alerts;
create policy recipe_price_alerts_manage on public.recipe_price_alerts for all to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));

do $$
declare t text;
begin
 foreach t in array array['recipes','recipe_ingredients','recipe_settings','recipe_cost_snapshots','recipe_price_alerts'] loop
  execute format('drop trigger if exists aaa_workspace_subscription_guard on public.%I',t);
  execute format('create trigger aaa_workspace_subscription_guard before insert or update or delete on public.%I for each row execute function private.enforce_workspace_subscription_write()',t);
  execute format('drop trigger if exists ts_plan_feature_guard on public.%I',t);
  execute format('create trigger ts_plan_feature_guard before insert or update or delete on public.%I for each row execute function private.enforce_workspace_feature_write(''menu_costing'')',t);
 end loop;
end $$;

create or replace function public.save_recipe_with_ingredients(p_workspace_id uuid,p_recipe_id uuid,p_recipe jsonb,p_ingredients jsonb)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid;v_item jsonb;v_product uuid;v_sub uuid;v_quantity numeric;v_unit text;
begin
 if not private.has_role(p_workspace_id,array['owner','manager']::text[]) then raise exception 'Owner or manager access required'; end if;
 if nullif(trim(coalesce(p_recipe->>'name','')),'') is null then raise exception 'Enter a recipe name'; end if;
 if p_recipe_id is not null and not exists(select 1 from public.recipes where id=p_recipe_id and workspace_id=p_workspace_id) then raise exception 'Recipe not found in this workspace'; end if;
 if nullif(p_recipe->>'venue_id','') is not null and not exists(select 1 from public.venues where id=(p_recipe->>'venue_id')::uuid and workspace_id=p_workspace_id) then raise exception 'Choose a venue in this workspace'; end if;
 if p_recipe_id is null then
  insert into public.recipes(workspace_id,venue_id,name,category,recipe_type,yield_quantity,yield_unit,selling_price_inc_vat,vat_rate_percent,target_gp_percent,active,notes,created_by)
  values(p_workspace_id,nullif(p_recipe->>'venue_id','')::uuid,trim(p_recipe->>'name'),coalesce(nullif(p_recipe->>'category',''),'Drinks'),coalesce(nullif(p_recipe->>'recipe_type',''),'drink'),coalesce(nullif(p_recipe->>'yield_quantity','')::numeric,1),coalesce(nullif(p_recipe->>'yield_unit',''),'each'),coalesce(nullif(p_recipe->>'selling_price_inc_vat','')::numeric,0),coalesce(nullif(p_recipe->>'vat_rate_percent','')::numeric,20),coalesce(nullif(p_recipe->>'target_gp_percent','')::numeric,70),coalesce((p_recipe->>'active')::boolean,true),nullif(p_recipe->>'notes',''),auth.uid())
  returning id into v_id;
 else
  v_id:=p_recipe_id;
  update public.recipes set venue_id=nullif(p_recipe->>'venue_id','')::uuid,name=trim(p_recipe->>'name'),category=coalesce(nullif(p_recipe->>'category',''),'Drinks'),recipe_type=coalesce(nullif(p_recipe->>'recipe_type',''),'drink'),yield_quantity=coalesce(nullif(p_recipe->>'yield_quantity','')::numeric,1),yield_unit=coalesce(nullif(p_recipe->>'yield_unit',''),'each'),selling_price_inc_vat=coalesce(nullif(p_recipe->>'selling_price_inc_vat','')::numeric,0),vat_rate_percent=coalesce(nullif(p_recipe->>'vat_rate_percent','')::numeric,20),target_gp_percent=coalesce(nullif(p_recipe->>'target_gp_percent','')::numeric,70),active=coalesce((p_recipe->>'active')::boolean,true),notes=nullif(p_recipe->>'notes',''),updated_at=now()
  where id=v_id and workspace_id=p_workspace_id;
 end if;
 if jsonb_typeof(coalesce(p_ingredients,'[]'::jsonb))<>'array' then raise exception 'Recipe ingredients must be a list'; end if;
 for v_item in select value from jsonb_array_elements(coalesce(p_ingredients,'[]'::jsonb)) loop
  v_product:=nullif(v_item->>'product_id','')::uuid;v_sub:=nullif(v_item->>'sub_recipe_id','')::uuid;
  v_quantity:=nullif(v_item->>'quantity','')::numeric;v_unit:=coalesce(v_item->>'unit','each');
  if (v_product is null)=(v_sub is null) then raise exception 'Each ingredient must be one stock product or one sub-recipe'; end if;
  if v_quantity is null or v_quantity<=0 then raise exception 'Ingredient quantities must be greater than zero'; end if;
  if v_unit not in ('ml','cl','l','g','kg','each','pint','measure') then raise exception 'Choose a valid ingredient unit'; end if;
  if v_product is not null and not exists(select 1 from public.products where id=v_product and workspace_id=p_workspace_id) then raise exception 'A selected product is outside this workspace'; end if;
  if v_sub is not null then
   if v_sub=v_id then raise exception 'A recipe cannot contain itself'; end if;
   if not exists(select 1 from public.recipes where id=v_sub and workspace_id=p_workspace_id and recipe_type='sub_recipe') then raise exception 'Choose a valid sub-recipe in this workspace'; end if;
   if exists(with recursive descendants(id) as (select sub_recipe_id from public.recipe_ingredients where recipe_id=v_sub and sub_recipe_id is not null union select ri.sub_recipe_id from public.recipe_ingredients ri join descendants d on ri.recipe_id=d.id where ri.sub_recipe_id is not null) select 1 from descendants where id=v_id) then raise exception 'This sub-recipe would create a recipe loop'; end if;
  end if;
 end loop;
 delete from public.recipe_ingredients where recipe_id=v_id and workspace_id=p_workspace_id;
 for v_item in select value from jsonb_array_elements(coalesce(p_ingredients,'[]'::jsonb)) loop
  insert into public.recipe_ingredients(workspace_id,recipe_id,product_id,sub_recipe_id,quantity,unit,sort_order,notes)
  values(p_workspace_id,v_id,nullif(v_item->>'product_id','')::uuid,nullif(v_item->>'sub_recipe_id','')::uuid,(v_item->>'quantity')::numeric,coalesce(v_item->>'unit','each'),coalesce((v_item->>'sort_order')::integer,0),nullif(v_item->>'notes',''));
 end loop;
 return v_id;
end;
$$;
revoke all on function public.save_recipe_with_ingredients(uuid,uuid,jsonb,jsonb) from public,anon;
grant execute on function public.save_recipe_with_ingredients(uuid,uuid,jsonb,jsonb) to authenticated;

create or replace function public.delete_recipe(p_workspace_id uuid,p_recipe_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
 if not private.has_role(p_workspace_id,array['owner','manager']::text[]) then raise exception 'Owner or manager access required'; end if;
 if exists(select 1 from public.recipe_ingredients where workspace_id=p_workspace_id and sub_recipe_id=p_recipe_id) then raise exception 'This sub-recipe is used by another recipe. Remove it from those recipes first.'; end if;
 delete from public.recipes where workspace_id=p_workspace_id and id=p_recipe_id;
 return found;
end;
$$;
revoke all on function public.delete_recipe(uuid,uuid) from public,anon;
grant execute on function public.delete_recipe(uuid,uuid) to authenticated;