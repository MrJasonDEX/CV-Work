-- 20261215_04: prevent overlapping stocktake sessions.
-- A full count conflicts with every area; partial counts also conflict if areas share a product.
create or replace function public.start_stocktake(p_workspace_id uuid,p_type text,p_area_id uuid default null,p_note text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_actor uuid:=auth.uid();
begin
 if v_actor is null or not private.has_workspace_role(p_workspace_id,array['owner','admin','manager']) then raise exception 'Manager access required';end if;
 if p_type not in ('full','partial') or (p_type='full' and p_area_id is not null) or (p_type='partial' and p_area_id is null) then raise exception 'Invalid stocktake selection';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_workspace_id::text,0));
 if exists(select 1 from public.stocktakes st where st.workspace_id=p_workspace_id and st.status in ('in_progress','submitted')
 and (p_area_id is null or st.area_id is null or st.area_id=p_area_id
 or exists(select 1 from public.product_areas selected_area join public.product_areas active_area on active_area.product_id=selected_area.product_id and active_area.workspace_id=selected_area.workspace_id where selected_area.workspace_id=p_workspace_id and selected_area.area_id=p_area_id and active_area.area_id=st.area_id)))
 then raise exception 'An active stocktake already covers this area or one of its products';end if;
 insert into public.stocktakes(workspace_id,type,area_id,started_by,note) values(p_workspace_id,p_type,p_area_id,v_actor,p_note) returning id into v_id;
 insert into public.stocktake_counts(stocktake_id,workspace_id,product_id,expected_qty,counted_qty,counted_by,counted_at,client_id)
 select v_id,p_workspace_id,p.id,coalesce(sl.quantity,0),coalesce(sl.quantity,0),v_actor,null,gen_random_uuid()
 from public.products p left join public.stock_levels sl on sl.product_id=p.id and sl.workspace_id=p_workspace_id
 where p.workspace_id=p_workspace_id and p.active=true
 and (p_type='full' or exists(select 1 from public.product_areas pa where pa.product_id=p.id and pa.area_id=p_area_id and pa.workspace_id=p_workspace_id));
 return v_id;
end $$;
revoke all on function public.start_stocktake(uuid,text,uuid,text) from public,anon;
grant execute on function public.start_stocktake(uuid,text,uuid,text) to authenticated;
