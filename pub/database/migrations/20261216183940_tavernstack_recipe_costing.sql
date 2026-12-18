-- TavernStack Phase 3: recipe and menu costing.
-- Additive only: existing stock, auth, venue and purchasing data is preserved.

alter table public.stock_products
  add column if not exists recipe_base_unit text,
  add column if not exists recipe_base_quantity numeric(14,4);

do $$
begin
  if not exists(select 1 from pg_constraint where conname='stock_products_recipe_base_unit_check') then
    alter table public.stock_products add constraint stock_products_recipe_base_unit_check
      check(recipe_base_unit is null or recipe_base_unit in('ml','g','each'));
  end if;
  if not exists(select 1 from pg_constraint where conname='stock_products_recipe_base_quantity_check') then
    alter table public.stock_products add constraint stock_products_recipe_base_quantity_check
      check(recipe_base_quantity is null or recipe_base_quantity>0);
  end if;
  if not exists(select 1 from pg_constraint where conname='stock_products_recipe_base_pair_check') then
    alter table public.stock_products add constraint stock_products_recipe_base_pair_check
      check((recipe_base_unit is null and recipe_base_quantity is null) or (recipe_base_unit is not null and recipe_base_quantity is not null));
  end if;
end $$;

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  name text not null check(char_length(trim(name)) between 2 and 160),
  category text not null default 'Drinks',
  description text,
  selling_price_inc_vat numeric(12,2) not null default 0 check(selling_price_inc_vat>=0),
  vat_rate numeric(5,2) not null default 20 check(vat_rate between 0 and 100),
  target_gp_percent numeric(5,2) not null default 70 check(target_gp_percent between 0 and 100),
  yield_quantity numeric(12,3) not null default 1 check(yield_quantity>0),
  yield_unit text not null default 'each' check(yield_unit in('each','portion','batch','pint')),
  is_active boolean not null default true,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,venue_id,id)
);

create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  venue_id uuid not null,
  recipe_id uuid not null,
  stock_product_id uuid,
  sub_recipe_id uuid,
  quantity numeric(14,4) not null check(quantity>0),
  unit text not null check(unit in('ml','cl','l','g','kg','each','pint','measure')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key(company_id,venue_id,recipe_id) references public.recipes(company_id,venue_id,id) on delete cascade,
  foreign key(company_id,stock_product_id) references public.stock_products(company_id,id),
  foreign key(company_id,venue_id,sub_recipe_id) references public.recipes(company_id,venue_id,id),
  check((stock_product_id is null) <> (sub_recipe_id is null))
);

create table if not exists public.recipe_settings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  venue_id uuid not null,
  default_target_gp_percent numeric(5,2) not null default 70 check(default_target_gp_percent between 0 and 100),
  cost_alert_threshold_percent numeric(5,2) not null default 2 check(cost_alert_threshold_percent between 0 and 100),
  default_measure_ml numeric(6,2) not null default 25 check(default_measure_ml between 1 and 100),
  updated_by uuid default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now(),
  unique(company_id,venue_id),
  foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);

create table if not exists public.recipe_cost_alerts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  venue_id uuid not null,
  recipe_id uuid not null,
  stock_product_id uuid not null,
  old_cost_ex_vat numeric(12,4) not null,
  new_cost_ex_vat numeric(12,4) not null,
  change_percent numeric(8,2) not null,
  status text not null default 'new' check(status in('new','acknowledged','dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key(company_id,venue_id,recipe_id) references public.recipes(company_id,venue_id,id) on delete cascade,
  foreign key(company_id,stock_product_id) references public.stock_products(company_id,id)
);

create index if not exists recipes_venue_active_idx on public.recipes(company_id,venue_id,is_active,name);
create index if not exists recipe_ingredients_recipe_idx on public.recipe_ingredients(company_id,venue_id,recipe_id,sort_order);
create index if not exists recipe_ingredients_product_idx on public.recipe_ingredients(company_id,stock_product_id) where stock_product_id is not null;
create index if not exists recipe_ingredients_subrecipe_idx on public.recipe_ingredients(company_id,venue_id,sub_recipe_id) where sub_recipe_id is not null;
create index if not exists recipe_cost_alerts_venue_status_idx on public.recipe_cost_alerts(company_id,venue_id,status,created_at desc);

alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_settings enable row level security;
alter table public.recipe_cost_alerts enable row level security;

revoke all on public.recipes,public.recipe_ingredients,public.recipe_settings,public.recipe_cost_alerts from anon,authenticated;
grant select on public.recipes to authenticated;
grant select on public.recipe_ingredients to authenticated;
grant select,insert,update on public.recipe_settings to authenticated;
grant select on public.recipe_cost_alerts to authenticated;

create policy "Venue members read recipes" on public.recipes
 for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers manage recipes" on public.recipes
 for all to authenticated
 using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id))
 with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));

create policy "Venue members read recipe ingredients" on public.recipe_ingredients
 for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers manage recipe ingredients" on public.recipe_ingredients
 for all to authenticated
 using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id))
 with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));

create policy "Venue members read recipe settings" on public.recipe_settings
 for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers manage recipe settings" on public.recipe_settings
 for all to authenticated
 using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id))
 with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));

create policy "Venue members read recipe cost alerts" on public.recipe_cost_alerts
 for select to authenticated using(private.can_access_venue(company_id,venue_id));

create or replace function private.save_recipe(p_recipe jsonb,p_ingredients jsonb)
returns uuid language plpgsql security definer set search_path='' as $function$
declare
 v_user uuid:=auth.uid();
 v_company uuid;
 v_venue uuid;
 v_recipe_id uuid;
 v_sub_recipe uuid;
 v_product uuid;
 v_role text;
 v_item jsonb;
 v_name text;
 v_quantity numeric;
 v_unit text;
 v_cycle boolean;
 v_count integer:=0;
begin
 if v_user is null then raise exception 'Sign in to save a recipe.'; end if;
 if p_recipe is null or jsonb_typeof(p_recipe)<>'object' then raise exception 'Recipe details are missing.'; end if;
 if p_ingredients is null or jsonb_typeof(p_ingredients)<>'array' or jsonb_array_length(p_ingredients)=0 then raise exception 'Add at least one ingredient.'; end if;
 v_company:=(p_recipe->>'company_id')::uuid;
 v_venue:=(p_recipe->>'venue_id')::uuid;
 v_recipe_id:=nullif(p_recipe->>'id','')::uuid;
 v_name:=trim(coalesce(p_recipe->>'name',''));
 if char_length(v_name)<2 or char_length(v_name)>160 then raise exception 'Enter a recipe name between 2 and 160 characters.'; end if;
 select role into v_role from public.company_memberships
  where company_id=v_company and user_id=v_user and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_company,v_venue) then
  raise exception 'You do not have permission to manage recipes at this venue.';
 end if;
 insert into public.recipe_settings(company_id,venue_id) values(v_company,v_venue) on conflict(company_id,venue_id) do nothing;
 if v_recipe_id is not null then
  perform 1 from public.recipes where id=v_recipe_id and company_id=v_company and venue_id=v_venue for update;
  if not found then raise exception 'Recipe not found for this venue.'; end if;
  update public.recipes set name=v_name,category=coalesce(nullif(trim(p_recipe->>'category'),''),'Drinks'),
   description=nullif(trim(p_recipe->>'description'),''),selling_price_inc_vat=greatest(coalesce((p_recipe->>'selling_price_inc_vat')::numeric,0),0),
   vat_rate=coalesce((p_recipe->>'vat_rate')::numeric,20),target_gp_percent=coalesce((p_recipe->>'target_gp_percent')::numeric,70),
   yield_quantity=coalesce((p_recipe->>'yield_quantity')::numeric,1),yield_unit=coalesce(nullif(p_recipe->>'yield_unit',''),'each'),updated_at=now()
   where id=v_recipe_id;
 else
  insert into public.recipes(company_id,venue_id,name,category,description,selling_price_inc_vat,vat_rate,target_gp_percent,yield_quantity,yield_unit,created_by)
  values(v_company,v_venue,v_name,coalesce(nullif(trim(p_recipe->>'category'),''),'Drinks'),nullif(trim(p_recipe->>'description'),''),greatest(coalesce((p_recipe->>'selling_price_inc_vat')::numeric,0),0),coalesce((p_recipe->>'vat_rate')::numeric,20),coalesce((p_recipe->>'target_gp_percent')::numeric,70),coalesce((p_recipe->>'yield_quantity')::numeric,1),coalesce(nullif(p_recipe->>'yield_unit',''),'each'),v_user)
  returning id into v_recipe_id;
 end if;
 delete from public.recipe_ingredients where recipe_id=v_recipe_id;
 for v_item in select value from jsonb_array_elements(p_ingredients) loop
  v_product:=nullif(v_item->>'stock_product_id','')::uuid;
  v_sub_recipe:=nullif(v_item->>'sub_recipe_id','')::uuid;
  v_quantity:=coalesce((v_item->>'quantity')::numeric,0);
  v_unit:=coalesce(v_item->>'unit','');
  if v_quantity<=0 then raise exception 'Ingredient quantities must be greater than zero.'; end if;
  if v_unit not in('ml','cl','l','g','kg','each','pint','measure') then raise exception 'Choose a supported ingredient unit.'; end if;
  if (v_product is null)=(v_sub_recipe is null) then raise exception 'Each ingredient must be either a stock product or a sub-recipe.'; end if;
  if v_product is not null then
   if not exists(select 1 from public.stock_products where id=v_product and company_id=v_company and is_active) then raise exception 'One of the selected stock products is unavailable.'; end if;
  else
   if v_sub_recipe=v_recipe_id or not exists(select 1 from public.recipes where id=v_sub_recipe and company_id=v_company and venue_id=v_venue and is_active) then raise exception 'Choose an active sub-recipe from this venue.'; end if;
   with recursive dependencies(id) as (
    select sub_recipe_id from public.recipe_ingredients where recipe_id=v_sub_recipe and sub_recipe_id is not null
    union
    select ri.sub_recipe_id from public.recipe_ingredients ri join dependencies d on ri.recipe_id=d.id where ri.sub_recipe_id is not null
   ) select exists(select 1 from dependencies where id=v_recipe_id) into v_cycle;
   if v_cycle then raise exception 'That sub-recipe would create a circular recipe.'; end if;
  end if;
  insert into public.recipe_ingredients(company_id,venue_id,recipe_id,stock_product_id,sub_recipe_id,quantity,unit,sort_order)
  values(v_company,v_venue,v_recipe_id,v_product,v_sub_recipe,v_quantity,v_unit,v_count);
  v_count:=v_count+1;
 end loop;
 return v_recipe_id;
end; $function$;

create or replace function public.save_recipe(p_recipe jsonb,p_ingredients jsonb)
returns uuid language sql security invoker set search_path='' as $function$
 select private.save_recipe(p_recipe,p_ingredients);
$function$;

create or replace function private.record_recipe_cost_increase()
returns trigger language plpgsql security definer set search_path='' as $function$
declare v_change numeric(8,2);
begin
 if new.cost_price_ex_vat<=old.cost_price_ex_vat or old.cost_price_ex_vat<=0 then return new; end if;
 v_change:=round(((new.cost_price_ex_vat-old.cost_price_ex_vat)/old.cost_price_ex_vat)*100,2);
 with recursive affected(recipe_id,company_id,venue_id) as (
  select ri.recipe_id,ri.company_id,ri.venue_id from public.recipe_ingredients ri
   where ri.stock_product_id=new.id and ri.company_id=new.company_id
  union
  select parent.recipe_id,parent.company_id,parent.venue_id
   from public.recipe_ingredients parent join affected child
    on parent.sub_recipe_id=child.recipe_id and parent.company_id=child.company_id and parent.venue_id=child.venue_id
 )
 insert into public.recipe_cost_alerts(company_id,venue_id,recipe_id,stock_product_id,old_cost_ex_vat,new_cost_ex_vat,change_percent)
 select a.company_id,a.venue_id,a.recipe_id,new.id,old.cost_price_ex_vat,new.cost_price_ex_vat,v_change
 from affected a join public.recipe_settings settings on settings.company_id=a.company_id and settings.venue_id=a.venue_id
 where v_change>=settings.cost_alert_threshold_percent;
 return new;
end; $function$;

drop trigger if exists stock_product_recipe_cost_alert on public.stock_products;
create trigger stock_product_recipe_cost_alert after update of cost_price_ex_vat on public.stock_products
 for each row execute function private.record_recipe_cost_increase();


create or replace function private.set_recipe_active(p_recipe_id uuid,p_is_active boolean)
returns void language plpgsql security definer set search_path='' as $function$
declare v_recipe public.recipes%rowtype; v_role text;
begin
 if auth.uid() is null then raise exception 'Sign in to update this recipe.'; end if;
 select * into v_recipe from public.recipes where id=p_recipe_id for update;
 if not found then raise exception 'Recipe not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v_recipe.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_recipe.company_id,v_recipe.venue_id) then raise exception 'You cannot update recipes for this venue.'; end if;
 update public.recipes set is_active=p_is_active,updated_at=now() where id=p_recipe_id;
end; $function$;

create or replace function public.set_recipe_active(p_recipe_id uuid,p_is_active boolean)
returns void language sql security invoker set search_path='' as $function$
 select private.set_recipe_active(p_recipe_id,p_is_active);
$function$;

create or replace function private.update_recipe_cost_alert(p_alert_id uuid,p_status text)
returns void language plpgsql security definer set search_path='' as $function$
declare v_alert public.recipe_cost_alerts%rowtype; v_role text;
begin
 if auth.uid() is null then raise exception 'Sign in to update this alert.'; end if;
 if p_status not in('acknowledged','dismissed') then raise exception 'Choose acknowledge or dismiss.'; end if;
 select * into v_alert from public.recipe_cost_alerts where id=p_alert_id for update;
 if not found then raise exception 'Price alert not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v_alert.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_alert.company_id,v_alert.venue_id) then raise exception 'You cannot update alerts for this venue.'; end if;
 update public.recipe_cost_alerts set status=p_status,updated_at=now() where id=p_alert_id;
end; $function$;

create or replace function public.update_recipe_cost_alert(p_alert_id uuid,p_status text)
returns void language sql security invoker set search_path='' as $function$
 select private.update_recipe_cost_alert(p_alert_id,p_status);
$function$;

revoke all on function private.save_recipe(jsonb,jsonb) from public,anon,authenticated;
revoke all on function private.record_recipe_cost_increase() from public,anon,authenticated;
revoke all on function private.set_recipe_active(uuid,boolean) from public,anon,authenticated;
revoke all on function private.update_recipe_cost_alert(uuid,text) from public,anon,authenticated;
grant execute on function private.save_recipe(jsonb,jsonb) to authenticated;
grant execute on function private.set_recipe_active(uuid,boolean) to authenticated;
grant execute on function private.update_recipe_cost_alert(uuid,text) to authenticated;
revoke all on function public.save_recipe(jsonb,jsonb) from public,anon;
grant execute on function public.save_recipe(jsonb,jsonb) to authenticated;
revoke all on function public.set_recipe_active(uuid,boolean) from public,anon;
revoke all on function public.update_recipe_cost_alert(uuid,text) from public,anon;
grant execute on function public.set_recipe_active(uuid,boolean) to authenticated;
grant execute on function public.update_recipe_cost_alert(uuid,text) to authenticated;
