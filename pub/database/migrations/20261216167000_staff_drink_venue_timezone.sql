-- Use each venue's local trading date for staff drink allowance limits.
create or replace function public.record_staff_drink(p_venue_id uuid,p_product_id uuid,p_quantity numeric,p_notes text default null)
returns uuid language plpgsql security invoker set search_path=''
as $$
declare v_workspace uuid;v_limit numeric;v_used numeric;v_id uuid;v_timezone text;v_trading_date date;
begin
 if auth.uid() is null then raise exception 'Sign in to record a staff drink'; end if;
 if p_quantity is null or p_quantity<=0 then raise exception 'Enter a valid quantity'; end if;
 select workspace_id,coalesce(nullif(timezone,''),'Europe/London') into v_workspace,v_timezone from public.venues where id=p_venue_id and active=true;
 if v_workspace is null or not private.is_member(v_workspace) then raise exception 'Venue not found or access denied'; end if;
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
