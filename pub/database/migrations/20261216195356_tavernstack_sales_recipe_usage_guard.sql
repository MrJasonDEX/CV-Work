-- Prevent misleading EPOS theoretical usage when recipe pack bases are incomplete,
-- and apply the till-to-recipe quantity multiplier to every generated ingredient row.
create or replace function private.guard_sales_recipe_cost_basis()
returns trigger language plpgsql security definer set search_path='' as $function$
declare v_missing boolean;
begin
 if new.mapping_type<>'recipe' or new.recipe_id is null then return new; end if;
 with recursive recipe_tree(recipe_id,path) as (
  select new.recipe_id,array[new.recipe_id]
  union all
  select ri.sub_recipe_id,tree.path||ri.sub_recipe_id
  from recipe_tree tree
  join public.recipe_ingredients ri on ri.recipe_id=tree.recipe_id and ri.company_id=new.company_id and ri.venue_id=new.venue_id and ri.sub_recipe_id is not null
  where not ri.sub_recipe_id=any(tree.path)
 )
 select exists(
  select 1 from recipe_tree tree
  join public.recipe_ingredients ri on ri.recipe_id=tree.recipe_id and ri.company_id=new.company_id and ri.venue_id=new.venue_id and ri.stock_product_id is not null
  join public.stock_products p on p.id=ri.stock_product_id and p.company_id=new.company_id
  where p.recipe_base_unit is null or p.recipe_base_quantity is null or
   (p.recipe_base_unit='ml' and ri.unit not in('ml','cl','l','pint','measure')) or
   (p.recipe_base_unit='g' and ri.unit not in('g','kg')) or
   (p.recipe_base_unit='each' and ri.unit<>'each')
 ) into v_missing;
 if v_missing then raise exception 'This recipe contains an ingredient without a compatible pack size and base unit. Complete the product recipe basis in Stock & orders before importing these sales.'; end if;
 return new;
end; $function$;
revoke all on function private.guard_sales_recipe_cost_basis() from public,anon,authenticated;
drop trigger if exists sales_recipe_cost_basis_guard on public.sales_import_lines;
create trigger sales_recipe_cost_basis_guard before insert on public.sales_import_lines
 for each row execute function private.guard_sales_recipe_cost_basis();

create or replace function private.scale_recipe_sales_usage()
returns trigger language plpgsql security definer set search_path='' as $function$
declare v_type text;v_multiplier numeric;
begin
 select mapping_type,quantity_per_sale into v_type,v_multiplier from public.sales_import_lines where id=new.import_line_id;
 if v_type='recipe' then
  new.quantity:=new.quantity*coalesce(v_multiplier,1);
  new.cost_value_ex_vat:=round(new.cost_value_ex_vat*coalesce(v_multiplier,1),2);
 end if;
 return new;
end; $function$;
revoke all on function private.scale_recipe_sales_usage() from public,anon,authenticated;
drop trigger if exists sales_recipe_usage_multiplier on public.sales_theoretical_usage;
create trigger sales_recipe_usage_multiplier before insert on public.sales_theoretical_usage
 for each row execute function private.scale_recipe_sales_usage();
