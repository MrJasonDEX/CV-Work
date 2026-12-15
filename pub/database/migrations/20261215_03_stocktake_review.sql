-- 20261215_03: stocktake review and safe completion
alter table public.stocktakes add column if not exists review_note text;
create or replace function public.complete_stocktake(p_stocktake_id uuid,p_review_note text)
returns void language plpgsql security definer set search_path='' as $$
declare v_workspace uuid; v_status text; v_actor uuid:=auth.uid(); r record; v_count integer;
begin
 if v_actor is null then raise exception 'Authentication required'; end if;
 select workspace_id,status into v_workspace,v_status from public.stocktakes where id=p_stocktake_id for update;
 if not found or not private.has_workspace_role(v_workspace,array['owner','admin','manager']) then raise exception 'Manager access required'; end if;
 if v_status='completed' then return; end if;
 if v_status not in ('in_progress','submitted') then raise exception 'Stocktake cannot be completed'; end if;
 select count(*) into v_count from public.stocktake_counts where stocktake_id=p_stocktake_id and counted_at is not null;
 if v_count=0 then raise exception 'Count at least one product before completing'; end if;
 for r in select product_id,counted_qty from public.stocktake_counts where stocktake_id=p_stocktake_id and counted_at is not null order by product_id loop
  perform public.record_stock_count(r.product_id,r.counted_qty,'Stocktake '||p_stocktake_id::text);
 end loop;
 update public.stocktakes set status='completed',completed_by=v_actor,completed_at=now(),review_note=nullif(btrim(p_review_note),'') where id=p_stocktake_id;
 insert into public.audit_log(workspace_id,actor_user_id,action,entity_type,entity_id,details)
 values(v_workspace,v_actor,'stocktake_completed','stocktake',p_stocktake_id,jsonb_build_object('counts',v_count,'review_note',nullif(btrim(p_review_note),'')));
end $$;
create or replace function public.complete_stocktake(p_stocktake_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin perform public.complete_stocktake(p_stocktake_id,null::text); end $$;
revoke all on function public.complete_stocktake(uuid,text) from public,anon;
revoke all on function public.complete_stocktake(uuid) from public,anon;
grant execute on function public.complete_stocktake(uuid,text) to authenticated;
grant execute on function public.complete_stocktake(uuid) to authenticated;
