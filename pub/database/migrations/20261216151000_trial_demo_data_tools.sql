create table if not exists public.demo_seed_records (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 record_type text not null check(record_type in ('products','suppliers','stock_levels')),
 record_id uuid not null,
 archived_at timestamptz,
 created_at timestamptz not null default now(),
 primary key(workspace_id,record_type,record_id)
);
create index if not exists demo_seed_records_workspace_idx on public.demo_seed_records(workspace_id,record_type) where archived_at is null;
alter table public.demo_seed_records enable row level security;
revoke all on public.demo_seed_records from anon,authenticated;
grant select on public.demo_seed_records to authenticated;
drop policy if exists demo_seed_records_manager_read on public.demo_seed_records;
create policy demo_seed_records_manager_read on public.demo_seed_records for select to authenticated using (private.has_role(workspace_id,array['owner','manager']::text[]));
drop trigger if exists aaa_workspace_subscription_guard on public.demo_seed_records;
create trigger aaa_workspace_subscription_guard before insert or update or delete on public.demo_seed_records for each row execute function private.enforce_workspace_subscription_write();

create or replace function public.seed_workspace_demo_data()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_workspace uuid;v_venue uuid;v_drinks uuid;v_food uuid;v_product uuid;v_item record;v_products integer:=0;v_levels integer:=0;
begin
 select wm.workspace_id into v_workspace from public.workspace_members wm where wm.user_id=auth.uid() and wm.role in ('owner','manager') limit 1;
 if v_workspace is null then raise exception 'Owner or manager access required'; end if;
 if exists(select 1 from public.demo_seed_records where workspace_id=v_workspace) then raise exception 'Demo data has already been added to this workspace'; end if;
 if not exists(select 1 from public.subscription_accounts sa where sa.workspace_id=v_workspace and sa.lifecycle_status='trial' and sa.trial_ends_at>now()) then raise exception 'Demo data is available during an active trial only'; end if;
 select id into v_venue from public.venues where workspace_id=v_workspace and active=true order by created_at limit 1;
 if v_venue is null then raise exception 'Add a venue before loading demo data'; end if;
 insert into public.suppliers(workspace_id,name,notes) values(v_workspace,'Demo Drinks Wholesaler','Sample supplier — demo data') returning id into v_drinks;
 insert into public.suppliers(workspace_id,name,notes) values(v_workspace,'Demo Food & Snacks','Sample supplier — demo data') returning id into v_food;
 insert into public.demo_seed_records(workspace_id,record_type,record_id) values(v_workspace,'suppliers',v_drinks),(v_workspace,'suppliers',v_food);
 for v_item in select * from (values
  ('Tennent''s Lager 50L Keg','Lager','keg','50L',118.00,4.80,1,3,'drinks'),
  ('Guinness Draught 50L Keg','Stout','keg','50L',132.00,5.20,1,3,'drinks'),
  ('Stella Artois 24 x 330ml','Lager','case','24 x 330ml',22.00,4.90,2,5,'drinks'),
  ('Strongbow Original 50L Keg','Cider','keg','50L',104.00,4.60,1,3,'drinks'),
  ('Smirnoff Vodka 70cl','Spirits','bottle','70cl',15.50,3.50,2,4,'drinks'),
  ('Gordon''s London Dry Gin 70cl','Spirits','bottle','70cl',16.00,3.60,2,4,'drinks'),
  ('Jack Daniel''s Old No. 7 70cl','Spirits','bottle','70cl',22.00,4.20,1,3,'drinks'),
  ('Coca-Cola 24 x 330ml','Soft drinks','case','24 x 330ml',14.00,2.60,2,5,'drinks'),
  ('Diet Coke 24 x 330ml','Soft drinks','case','24 x 330ml',13.50,2.60,2,5,'drinks'),
  ('Schweppes Tonic 24 x 200ml','Mixers','case','24 x 200ml',11.50,2.40,2,4,'drinks'),
  ('Walkers Ready Salted 32 Pack','Snacks','case','32 x 25g',12.00,1.20,1,3,'food'),
  ('KP Salted Peanuts 24 x 50g','Snacks','case','24 x 50g',10.00,1.30,1,3,'food')
 ) as t(name,category,stock_unit,pack_size,unit_cost,sale_price,reorder_level,par_level,supplier_group)
 loop
  insert into public.products(workspace_id,supplier_id,name,category,stock_unit,pack_size,unit_cost,sale_price,reorder_level,par_level,active)
  values(v_workspace,case when v_item.supplier_group='food' then v_food else v_drinks end,v_item.name,v_item.category,v_item.stock_unit,v_item.pack_size,v_item.unit_cost,v_item.sale_price,v_item.reorder_level,v_item.par_level,true)
  returning id into v_product;
  insert into public.demo_seed_records(workspace_id,record_type,record_id) values(v_workspace,'products',v_product);
  v_products:=v_products+1;
  insert into public.stock_levels(workspace_id,venue_id,product_id,quantity) values(v_workspace,v_venue,v_product,case when v_item.stock_unit='keg' then 1 else 3 end) returning id into v_product;
  insert into public.demo_seed_records(workspace_id,record_type,record_id) values(v_workspace,'stock_levels',v_product);
  v_levels:=v_levels+1;
 end loop;
 return jsonb_build_object('seeded',true,'products',v_products,'suppliers',2,'stock_levels',v_levels);
end;
$$;
revoke all on function public.seed_workspace_demo_data() from public,anon;
grant execute on function public.seed_workspace_demo_data() to authenticated;

create or replace function public.remove_workspace_demo_data()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_workspace uuid;v_level uuid;v_product uuid;v_supplier uuid;v_deleted_levels integer:=0;v_deleted_products integer:=0;v_archived_products integer:=0;v_deleted_suppliers integer:=0;v_archived_suppliers integer:=0;
begin
 select wm.workspace_id into v_workspace from public.workspace_members wm where wm.user_id=auth.uid() and wm.role in ('owner','manager') limit 1;
 if v_workspace is null then raise exception 'Owner or manager access required'; end if;
 for v_level in select record_id from public.demo_seed_records where workspace_id=v_workspace and record_type='stock_levels' and archived_at is null loop
  delete from public.stock_levels where id=v_level and workspace_id=v_workspace;
  if found then v_deleted_levels:=v_deleted_levels+1; end if;
 end loop;
 for v_product in select record_id from public.demo_seed_records where workspace_id=v_workspace and record_type='products' and archived_at is null loop
  if exists(select 1 from public.stock_movements where workspace_id=v_workspace and product_id=v_product)
   or exists(select 1 from public.stocktake_lines where workspace_id=v_workspace and product_id=v_product)
   or exists(select 1 from public.purchase_order_items where workspace_id=v_workspace and product_id=v_product) then
    update public.products set active=false,supplier_id=null,updated_at=now() where id=v_product and workspace_id=v_workspace;
    update public.demo_seed_records set archived_at=now() where workspace_id=v_workspace and record_type='products' and record_id=v_product;
    v_archived_products:=v_archived_products+1;
   else
    delete from public.products where id=v_product and workspace_id=v_workspace;
    if found then v_deleted_products:=v_deleted_products+1; end if;
    delete from public.demo_seed_records where workspace_id=v_workspace and record_type='products' and record_id=v_product;
   end if;
 end loop;
 for v_supplier in select record_id from public.demo_seed_records where workspace_id=v_workspace and record_type='suppliers' and archived_at is null loop
  if exists(select 1 from public.purchase_orders where workspace_id=v_workspace and supplier_id=v_supplier)
   or exists(select 1 from public.products where workspace_id=v_workspace and supplier_id=v_supplier) then
    update public.suppliers set active=false where id=v_supplier and workspace_id=v_workspace;
    update public.demo_seed_records set archived_at=now() where workspace_id=v_workspace and record_type='suppliers' and record_id=v_supplier;
    v_archived_suppliers:=v_archived_suppliers+1;
   else
    delete from public.suppliers where id=v_supplier and workspace_id=v_workspace;
    if found then v_deleted_suppliers:=v_deleted_suppliers+1; end if;
    delete from public.demo_seed_records where workspace_id=v_workspace and record_type='suppliers' and record_id=v_supplier;
   end if;
 end loop;
 delete from public.demo_seed_records where workspace_id=v_workspace and record_type='stock_levels';
 return jsonb_build_object('removed',true,'stock_levels',v_deleted_levels,'products_deleted',v_deleted_products,'products_archived',v_archived_products,'suppliers_deleted',v_deleted_suppliers,'suppliers_archived',v_archived_suppliers);
end;
$$;
revoke all on function public.remove_workspace_demo_data() from public,anon;
grant execute on function public.remove_workspace_demo_data() to authenticated;