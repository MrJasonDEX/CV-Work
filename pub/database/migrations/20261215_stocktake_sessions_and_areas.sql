-- BAR STOCK AI: stocktake sessions, storage areas and counting RPCs.
-- Applied to live Supabase project nrueqeftisjayvfdnqgo.
create unique index if not exists products_id_workspace_uidx on public.products(id,workspace_id);
create table if not exists public.storage_areas(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id) on delete cascade,
 name text not null,sort_order integer not null default 0,created_at timestamptz not null default now(),
 unique(workspace_id,name),unique(id,workspace_id)
);
create table if not exists public.product_areas(
 product_id uuid not null,area_id uuid not null,workspace_id uuid not null references public.workspaces(id) on delete cascade,
 sort_order integer not null default 0,primary key(product_id,area_id),
 foreign key(product_id,workspace_id) references public.products(id,workspace_id) on delete cascade,
 foreign key(area_id,workspace_id) references public.storage_areas(id,workspace_id) on delete cascade
);
create table if not exists public.stocktakes(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id) on delete cascade,
 type text not null check(type in ('full','partial')),area_id uuid,
 status text not null default 'in_progress' check(status in ('in_progress','submitted','completed','cancelled')),
 started_by uuid not null references auth.users(id),started_at timestamptz not null default now(),
 submitted_at timestamptz,completed_by uuid references auth.users(id),completed_at timestamptz,note text,
 foreign key(area_id,workspace_id) references public.storage_areas(id,workspace_id)
);
create unique index if not exists stocktakes_one_active_area_idx on public.stocktakes(workspace_id,coalesce(area_id,'00000000-0000-0000-0000-000000000000'::uuid)) where status in ('in_progress','submitted');
create table if not exists public.stocktake_counts(
 id uuid primary key default gen_random_uuid(),stocktake_id uuid not null references public.stocktakes(id) on delete cascade,
 workspace_id uuid not null references public.workspaces(id) on delete cascade,product_id uuid not null,
 expected_qty numeric(14,3) not null default 0,counted_qty numeric(14,3) not null check(counted_qty>=0),
 counted_by uuid not null references auth.users(id),counted_at timestamptz,client_id uuid not null,note text,
 unique(stocktake_id,product_id),unique(stocktake_id,client_id),
 foreign key(product_id,workspace_id) references public.products(id,workspace_id) on delete cascade
);
create index if not exists storage_areas_workspace_sort_idx on public.storage_areas(workspace_id,sort_order,name);
create index if not exists product_areas_area_sort_idx on public.product_areas(area_id,sort_order);
create index if not exists product_areas_workspace_product_idx on public.product_areas(workspace_id,product_id);
create index if not exists stocktakes_workspace_status_idx on public.stocktakes(workspace_id,status,started_at desc);
create index if not exists stocktake_counts_stocktake_idx on public.stocktake_counts(stocktake_id,product_id);
create index if not exists stocktake_counts_workspace_product_idx on public.stocktake_counts(workspace_id,product_id);
alter table public.storage_areas enable row level security;
alter table public.product_areas enable row level security;
alter table public.stocktakes enable row level security;
alter table public.stocktake_counts enable row level security;
drop policy if exists storage_areas_member_read on public.storage_areas;
create policy storage_areas_member_read on public.storage_areas for select to authenticated using(private.is_workspace_member(workspace_id));
drop policy if exists storage_areas_manager_write on public.storage_areas;
create policy storage_areas_manager_write on public.storage_areas for all to authenticated using(private.has_workspace_role(workspace_id,array['owner','admin','manager'])) with check(private.has_workspace_role(workspace_id,array['owner','admin','manager']));
drop policy if exists product_areas_member_read on public.product_areas;
create policy product_areas_member_read on public.product_areas for select to authenticated using(private.is_workspace_member(workspace_id));
drop policy if exists product_areas_manager_write on public.product_areas;
create policy product_areas_manager_write on public.product_areas for all to authenticated using(private.has_workspace_role(workspace_id,array['owner','admin','manager'])) with check(private.has_workspace_role(workspace_id,array['owner','admin','manager']));
drop policy if exists stocktakes_manager_update on public.stocktakes;
drop policy if exists stocktakes_member_read on public.stocktakes;
create policy stocktakes_member_read on public.stocktakes for select to authenticated using(private.is_workspace_member(workspace_id));
drop policy if exists stocktakes_manager_insert on public.stocktakes;
create policy stocktakes_manager_insert on public.stocktakes for insert to authenticated with check(private.has_workspace_role(workspace_id,array['owner','admin','manager']) and started_by=(select auth.uid()));
drop policy if exists stocktake_counts_member_read on public.stocktake_counts;
create policy stocktake_counts_member_read on public.stocktake_counts for select to authenticated using(private.is_workspace_member(workspace_id));
revoke all on public.storage_areas,public.product_areas,public.stocktakes,public.stocktake_counts from anon;
grant select,insert,update,delete on public.storage_areas,public.product_areas to authenticated;
grant select on public.stocktakes,public.stocktake_counts to authenticated;

insert into public.storage_areas(workspace_id,name,sort_order)
select w.id,v.name,v.sort_order from public.workspaces w
cross join (values('Back bar',10),('Cellar',20),('Store room',30)) v(name,sort_order)
where not exists(select 1 from public.storage_areas a where a.workspace_id=w.id)
on conflict(workspace_id,name) do nothing;

create or replace function public.start_stocktake(p_workspace_id uuid,p_type text,p_area_id uuid default null,p_note text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_actor uuid:=auth.uid();
begin
 if v_actor is null or not private.has_workspace_role(p_workspace_id,array['owner','admin','manager']) then raise exception 'Manager access required';end if;
 if p_type not in ('full','partial') or (p_type='full' and p_area_id is not null) or (p_type='partial' and p_area_id is null) then raise exception 'Invalid stocktake selection';end if;
 insert into public.stocktakes(workspace_id,type,area_id,started_by,note) values(p_workspace_id,p_type,p_area_id,v_actor,p_note) returning id into v_id;
 insert into public.stocktake_counts(stocktake_id,workspace_id,product_id,expected_qty,counted_qty,counted_by,counted_at,client_id)
 select v_id,p_workspace_id,p.id,coalesce(sl.quantity,0),coalesce(sl.quantity,0),v_actor,null,gen_random_uuid()
 from public.products p left join public.stock_levels sl on sl.product_id=p.id and sl.workspace_id=p_workspace_id
 where p.workspace_id=p_workspace_id and p.active=true
 and (p_type='full' or exists(select 1 from public.product_areas pa where pa.product_id=p.id and pa.area_id=p_area_id and pa.workspace_id=p_workspace_id));
 return v_id;
end $$;
create or replace function public.save_stocktake_count(p_stocktake_id uuid,p_product_id uuid,p_counted_qty numeric,p_client_id uuid,p_note text default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_workspace uuid;v_status text;v_actor uuid:=auth.uid();
begin
 if v_actor is null or p_counted_qty is null or p_counted_qty<0 or p_client_id is null then raise exception 'Invalid count';end if;
 select workspace_id,status into v_workspace,v_status from public.stocktakes where id=p_stocktake_id for update;
 if not found or not private.is_workspace_member(v_workspace) then raise exception 'Stocktake not found';end if;
 if v_status<>'in_progress' then raise exception 'Stocktake is locked';end if;
 update public.stocktake_counts set counted_qty=p_counted_qty,counted_by=v_actor,counted_at=now(),client_id=p_client_id,note=p_note where stocktake_id=p_stocktake_id and product_id=p_product_id;
 if not found then raise exception 'Product is not part of this stocktake';end if;
end $$;
create or replace function public.submit_stocktake(p_stocktake_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_workspace uuid;v_status text;
begin
 select workspace_id,status into v_workspace,v_status from public.stocktakes where id=p_stocktake_id for update;
 if not found or not private.is_workspace_member(v_workspace) then raise exception 'Stocktake not found';end if;
 if v_status<>'in_progress' then raise exception 'Stocktake cannot be submitted';end if;
 update public.stocktakes set status='submitted',submitted_at=now() where id=p_stocktake_id;
end $$;
create or replace function public.complete_stocktake(p_stocktake_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_workspace uuid;v_status text;v_actor uuid:=auth.uid();r record;v_count integer;
begin
 if v_actor is null then raise exception 'Authentication required';end if;
 select workspace_id,status into v_workspace,v_status from public.stocktakes where id=p_stocktake_id for update;
 if not found or not private.has_workspace_role(v_workspace,array['owner','admin','manager']) then raise exception 'Manager access required';end if;
 if v_status='completed' then return;end if;
 if v_status not in ('in_progress','submitted') then raise exception 'Stocktake cannot be completed';end if;
 select count(*) into v_count from public.stocktake_counts where stocktake_id=p_stocktake_id and counted_at is not null;
 if v_count=0 then raise exception 'Count at least one product before completing';end if;
 for r in select product_id,counted_qty from public.stocktake_counts where stocktake_id=p_stocktake_id and counted_at is not null order by product_id loop
  perform public.record_stock_count(r.product_id,r.counted_qty,'Stocktake '||p_stocktake_id::text);
 end loop;
 update public.stocktakes set status='completed',completed_by=v_actor,completed_at=now() where id=p_stocktake_id;
 insert into public.audit_log(workspace_id,actor_user_id,action,entity_type,entity_id,details) values(v_workspace,v_actor,'stocktake_completed','stocktake',p_stocktake_id,jsonb_build_object('counts',v_count));
end $$;
revoke all on function public.start_stocktake(uuid,text,uuid,text) from public,anon;
revoke all on function public.save_stocktake_count(uuid,uuid,numeric,uuid,text) from public,anon;
revoke all on function public.submit_stocktake(uuid) from public,anon;
revoke all on function public.complete_stocktake(uuid) from public,anon;
grant execute on function public.start_stocktake(uuid,text,uuid,text) to authenticated;
grant execute on function public.save_stocktake_count(uuid,uuid,numeric,uuid,text) to authenticated;
grant execute on function public.submit_stocktake(uuid) to authenticated;
grant execute on function public.complete_stocktake(uuid) to authenticated;
alter table public.stocktake_counts alter column counted_at drop not null;
