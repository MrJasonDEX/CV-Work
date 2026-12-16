-- TavernStack Phase 6: EPOS sales imports, item mappings and theoretical stock usage.
create table if not exists public.sales_imports(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 venue_id uuid not null,
 source_label text not null default 'Generic CSV',
 file_name text not null,
 period_start date not null,
 period_end date not null,
 status text not null default 'imported' check(status in('imported','processed')),
 row_count integer not null default 0 check(row_count>=0),
 total_gross_sales numeric(14,2) not null default 0 check(total_gross_sales>=0),
 imported_by uuid not null default auth.uid() references auth.users(id),
 imported_at timestamptz not null default now(),
 unique(company_id,venue_id,id),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 check(period_end>=period_start)
);
create table if not exists public.pos_item_mappings(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 external_item_key text not null,
 external_item_name text not null,
 mapping_type text not null check(mapping_type in('product','recipe')),
 stock_product_id uuid,
 recipe_id uuid,
 quantity_per_sale numeric(12,4) not null default 1 check(quantity_per_sale>0),
 updated_by uuid default auth.uid() references auth.users(id),
 updated_at timestamptz not null default now(),
 unique(company_id,venue_id,external_item_key),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 foreign key(company_id,stock_product_id) references public.stock_products(company_id,id),
 foreign key(company_id,venue_id,recipe_id) references public.recipes(company_id,venue_id,id),
 check((mapping_type='product' and stock_product_id is not null and recipe_id is null) or (mapping_type='recipe' and recipe_id is not null and stock_product_id is null))
);
create table if not exists public.pos_import_templates(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 name text not null check(char_length(trim(name)) between 2 and 100),
 source_label text not null default 'Generic CSV',
 column_mapping jsonb not null default '{}'::jsonb,
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(company_id,venue_id,name),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.sales_import_lines(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 import_id uuid not null,
 line_number integer not null,
 external_item_name text not null,
 external_item_key text not null,
 external_item_code text,
 quantity numeric(14,4) not null check(quantity>0),
 gross_sales numeric(14,2) not null check(gross_sales>=0),
 vat_rate numeric(5,2) not null default 20 check(vat_rate between 0 and 100),
 sold_at timestamptz,
 mapping_type text,
 stock_product_id uuid,
 recipe_id uuid,
 quantity_per_sale numeric(12,4) not null default 1,
 status text not null default 'unmapped' check(status in('mapped','unmapped')),
 foreign key(company_id,venue_id,import_id) references public.sales_imports(company_id,venue_id,id) on delete cascade,
 foreign key(company_id,stock_product_id) references public.stock_products(company_id,id),
 foreign key(company_id,venue_id,recipe_id) references public.recipes(company_id,venue_id,id),
 unique(import_id,line_number)
);
create table if not exists public.sales_theoretical_usage(
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 venue_id uuid not null,
 import_id uuid not null,
 import_line_id uuid not null references public.sales_import_lines(id) on delete cascade,
 product_id uuid not null,
 quantity numeric(14,5) not null check(quantity>=0),
 unit_cost_ex_vat numeric(14,4) not null default 0,
 cost_value_ex_vat numeric(14,2) not null default 0,
 foreign key(company_id,venue_id,import_id) references public.sales_imports(company_id,venue_id,id) on delete cascade,
 foreign key(company_id,product_id) references public.stock_products(company_id,id),
 unique(import_line_id,product_id)
);
create index if not exists sales_imports_venue_period_idx on public.sales_imports(company_id,venue_id,period_start,period_end);
create index if not exists sales_import_lines_import_idx on public.sales_import_lines(company_id,venue_id,import_id);
create index if not exists sales_import_lines_item_idx on public.sales_import_lines(company_id,venue_id,external_item_key);
create index if not exists sales_usage_import_product_idx on public.sales_theoretical_usage(company_id,venue_id,import_id,product_id);
alter table public.sales_imports enable row level security;
alter table public.pos_item_mappings enable row level security;
alter table public.pos_import_templates enable row level security;
alter table public.sales_import_lines enable row level security;
alter table public.sales_theoretical_usage enable row level security;
revoke all on public.sales_imports,public.pos_item_mappings,public.pos_import_templates,public.sales_import_lines,public.sales_theoretical_usage from anon,authenticated;
grant select on public.sales_imports,public.pos_item_mappings,public.pos_import_templates,public.sales_import_lines,public.sales_theoretical_usage to authenticated;
grant insert,update,delete on public.pos_item_mappings,public.pos_import_templates to authenticated;
create policy "Venue members read sales imports" on public.sales_imports for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Venue members read POS mappings" on public.pos_item_mappings for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers manage POS mappings" on public.pos_item_mappings for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Venue members read POS templates" on public.pos_import_templates for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Managers manage POS templates" on public.pos_import_templates for all to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id)) with check(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));
create policy "Venue members read sales import lines" on public.sales_import_lines for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy "Venue members read theoretical usage" on public.sales_theoretical_usage for select to authenticated using(private.can_access_venue(company_id,venue_id));

create or replace function private.save_sales_import(p_import jsonb,p_lines jsonb,p_mappings jsonb)
returns uuid language plpgsql security definer set search_path='' as $function$
declare
 v_user uuid:=auth.uid();v_company uuid;v_venue uuid;v_id uuid;v_role text;v_item jsonb;v_map jsonb;
 v_name text;v_key text;v_code text;v_qty numeric;v_gross numeric;v_vat numeric;v_sold timestamptz;
 v_mapping_type text;v_product uuid;v_recipe uuid;v_per_sale numeric;v_line_id uuid;v_line_number integer:=0;
 v_rows integer:=0;v_total numeric:=0;v_unit_cost numeric;v_measure numeric:=25;v_recipe_row public.recipes%rowtype;
begin
 if v_user is null then raise exception 'Sign in to import sales.'; end if;
 if p_import is null or jsonb_typeof(p_import)<>'object' or p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 then raise exception 'Choose a valid sales CSV and check its rows.'; end if;
 v_company:=(p_import->>'company_id')::uuid;v_venue:=(p_import->>'venue_id')::uuid;
 select role into v_role from public.company_memberships where company_id=v_company and user_id=v_user and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_company,v_venue) then raise exception 'You cannot import sales for this venue.'; end if;
 if coalesce(p_import->>'file_name','')='' or coalesce(p_import->>'period_start','')='' or coalesce(p_import->>'period_end','')='' then raise exception 'Enter the sales file name and date range.'; end if;
 if (p_import->>'period_end')::date<(p_import->>'period_start')::date then raise exception 'The sales end date must be on or after the start date.'; end if;
 select coalesce(default_measure_ml,25) into v_measure from public.recipe_settings where company_id=v_company and venue_id=v_venue;
 insert into public.sales_imports(company_id,venue_id,source_label,file_name,period_start,period_end,imported_by)
 values(v_company,v_venue,left(coalesce(p_import->>'source_label','Generic CSV'),80),left(p_import->>'file_name',255),(p_import->>'period_start')::date,(p_import->>'period_end')::date,v_user)
 returning id into v_id;
 for v_item in select value from jsonb_array_elements(p_lines) loop
  v_line_number:=v_line_number+1;v_name:=left(trim(coalesce(v_item->>'item_name','')),200);v_key:=lower(trim(v_name));v_code:=left(trim(v_item->>'item_code'),100);
  v_qty:=coalesce((v_item->>'quantity')::numeric,0);v_gross:=coalesce((v_item->>'gross_sales')::numeric,0);v_vat:=coalesce((v_item->>'vat_rate')::numeric,20);v_sold:=nullif(v_item->>'sold_at','')::timestamptz;
  if v_name='' or v_key='' or v_qty<=0 or v_gross<0 or v_vat<0 or v_vat>100 then raise exception 'Sales row % has an invalid item name, quantity, sales value or VAT rate.',v_line_number; end if;
  v_map:=null;
  if jsonb_typeof(p_mappings)='array' then select value into v_map from jsonb_array_elements(p_mappings) where lower(trim(value->>'external_item_name'))=v_key limit 1; end if;
  v_mapping_type:=null;v_product:=null;v_recipe:=null;v_per_sale:=1;
  if v_map is not null then
   v_mapping_type:=nullif(v_map->>'mapping_type','unmapped');v_product:=nullif(v_map->>'stock_product_id','')::uuid;v_recipe:=nullif(v_map->>'recipe_id','')::uuid;v_per_sale:=coalesce((v_map->>'quantity_per_sale')::numeric,1);
   if v_mapping_type is null then delete from public.pos_item_mappings where company_id=v_company and venue_id=v_venue and external_item_key=v_key;
   else
    if v_mapping_type='product' then
     if not exists(select 1 from public.stock_products where id=v_product and company_id=v_company and is_active) or v_recipe is not null then raise exception 'Sales mapping for % does not match an active stock product.',v_name; end if;
    elsif v_mapping_type='recipe' then
     if not exists(select 1 from public.recipes where id=v_recipe and company_id=v_company and venue_id=v_venue and is_active) or v_product is not null then raise exception 'Sales mapping for % does not match an active recipe at this venue.',v_name; end if;
    else raise exception 'Choose a product, recipe or unmapped for %.',v_name; end if;
    if v_per_sale<=0 then raise exception 'Quantity per sale must be greater than zero.'; end if;
    insert into public.pos_item_mappings(company_id,venue_id,external_item_key,external_item_name,mapping_type,stock_product_id,recipe_id,quantity_per_sale,updated_by,updated_at)
    values(v_company,v_venue,v_key,v_name,v_mapping_type,v_product,v_recipe,v_per_sale,v_user,now())
    on conflict(company_id,venue_id,external_item_key) do update set external_item_name=excluded.external_item_name,mapping_type=excluded.mapping_type,stock_product_id=excluded.stock_product_id,recipe_id=excluded.recipe_id,quantity_per_sale=excluded.quantity_per_sale,updated_by=excluded.updated_by,updated_at=now();
   end if;
  else
   select mapping_type,stock_product_id,recipe_id,quantity_per_sale into v_mapping_type,v_product,v_recipe,v_per_sale from public.pos_item_mappings where company_id=v_company and venue_id=v_venue and external_item_key=v_key;
  end if;
  if v_mapping_type='product' then
   select cost_price_ex_vat,vat_rate into v_unit_cost,v_vat from public.stock_products where id=v_product and company_id=v_company and is_active;
  elsif v_mapping_type='recipe' then
   select * into v_recipe_row from public.recipes where id=v_recipe and company_id=v_company and venue_id=v_venue and is_active;
   v_vat:=v_recipe_row.vat_rate;
  end if;
  insert into public.sales_import_lines(company_id,venue_id,import_id,line_number,external_item_name,external_item_key,external_item_code,quantity,gross_sales,vat_rate,sold_at,mapping_type,stock_product_id,recipe_id,quantity_per_sale,status)
  values(v_company,v_venue,v_id,v_line_number,v_name,v_key,nullif(v_code,''),v_qty,v_gross,v_vat,v_sold,v_mapping_type,v_product,v_recipe,coalesce(v_per_sale,1),case when v_mapping_type is null then 'unmapped' else 'mapped' end)
  returning id into v_line_id;
  if v_mapping_type='product' then
   insert into public.sales_theoretical_usage(company_id,venue_id,import_id,import_line_id,product_id,quantity,unit_cost_ex_vat,cost_value_ex_vat)
   select v_company,v_venue,v_id,v_line_id,v_product,v_qty*v_per_sale,coalesce(sp.cost_price_ex_vat,0),round(v_qty*v_per_sale*coalesce(sp.cost_price_ex_vat,0),2)
   from public.stock_products sp where sp.id=v_product and sp.company_id=v_company;
  elsif v_mapping_type='recipe' then
   with recursive recipe_tree(recipe_id,multiplier,path) as (
    select v_recipe_row.id,v_qty/ greatest(v_recipe_row.yield_quantity,0.001),array[v_recipe_row.id]
    union all
    select sub.id,tree.multiplier*ri.quantity/greatest(sub.yield_quantity,0.001),tree.path||sub.id
    from recipe_tree tree join public.recipe_ingredients ri on ri.recipe_id=tree.recipe_id and ri.company_id=v_company and ri.venue_id=v_venue and ri.sub_recipe_id is not null
    join public.recipes sub on sub.id=ri.sub_recipe_id and sub.company_id=v_company and sub.venue_id=v_venue and sub.is_active
    where not sub.id=any(tree.path)
   ),ingredients as (
    select ri.stock_product_id,tree.multiplier*ri.quantity as raw_quantity,ri.unit,sp.recipe_base_unit,sp.recipe_base_quantity,sp.cost_price_ex_vat,
     case when sp.recipe_base_unit='ml' then case ri.unit when 'ml' then ri.quantity when 'cl' then ri.quantity*10 when 'l' then ri.quantity*1000 when 'pint' then ri.quantity*568 when 'measure' then ri.quantity*v_measure else null end
      when sp.recipe_base_unit='g' then case ri.unit when 'g' then ri.quantity when 'kg' then ri.quantity*1000 else null end
      when sp.recipe_base_unit='each' then case ri.unit when 'each' then ri.quantity else null end else null end*tree.multiplier as base_quantity
    from recipe_tree tree join public.recipe_ingredients ri on ri.recipe_id=tree.recipe_id and ri.company_id=v_company and ri.venue_id=v_venue and ri.stock_product_id is not null
    join public.stock_products sp on sp.id=ri.stock_product_id and sp.company_id=v_company and sp.is_active
   )
   insert into public.sales_theoretical_usage(company_id,venue_id,import_id,import_line_id,product_id,quantity,unit_cost_ex_vat,cost_value_ex_vat)
   select v_company,v_venue,v_id,v_line_id,stock_product_id,sum(base_quantity/recipe_base_quantity),max(coalesce(cost_price_ex_vat,0)),round(sum(base_quantity/recipe_base_quantity*coalesce(cost_price_ex_vat,0)),2)
   from ingredients where base_quantity is not null and recipe_base_quantity>0 group by stock_product_id;
  end if;
  v_rows:=v_rows+1;v_total:=v_total+v_gross;
 end loop;
 update public.sales_imports set row_count=v_rows,total_gross_sales=v_total,status='processed' where id=v_id;
 return v_id;
end; $function$;
create or replace function public.save_sales_import(p_import jsonb,p_lines jsonb,p_mappings jsonb)
returns uuid language sql security invoker set search_path='' as $function$ select private.save_sales_import(p_import,p_lines,p_mappings); $function$;
revoke all on function private.save_sales_import(jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function private.save_sales_import(jsonb,jsonb,jsonb) to authenticated;
revoke all on function public.save_sales_import(jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.save_sales_import(jsonb,jsonb,jsonb) to authenticated;
