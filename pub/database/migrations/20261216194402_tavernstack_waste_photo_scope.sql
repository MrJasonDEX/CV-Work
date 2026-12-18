create or replace function private.record_waste(p_record jsonb)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v_user uuid:=auth.uid();v_company uuid;v_venue uuid;v_product uuid;v_quantity numeric;v_reason text;v_cost numeric;v_id uuid;v_role text;v_note text;v_photo text;
begin
 if v_user is null then raise exception 'Sign in to record wastage.'; end if;
 if p_record is null or jsonb_typeof(p_record)<>'object' then raise exception 'Wastage details are missing.'; end if;
 v_company:=(p_record->>'company_id')::uuid;v_venue:=(p_record->>'venue_id')::uuid;v_product:=(p_record->>'product_id')::uuid;
 v_quantity:=coalesce((p_record->>'quantity')::numeric,0);v_reason:=coalesce(p_record->>'reason','');v_note:=left(trim(p_record->>'notes'),500);v_photo:=left(p_record->>'photo_path',500);
 if v_quantity<=0 then raise exception 'Enter a quantity greater than zero.'; end if;
 if v_reason not in('spillage','out_of_date','returned','breakage','other') then raise exception 'Choose a wastage reason.'; end if;
 if v_photo is not null and v_photo not like v_company::text||'/'||v_venue::text||'/waste/%' then raise exception 'The waste photo must belong to this venue.'; end if;
 select role into v_role from public.company_memberships where company_id=v_company and user_id=v_user and status='active';
 if v_role not in('owner','admin','manager','staff') or not private.can_access_venue(v_company,v_venue) then raise exception 'You cannot record wastage for this venue.'; end if;
 select cost_price_ex_vat into v_cost from public.stock_products where id=v_product and company_id=v_company and is_active;
 if not found then raise exception 'Choose an active stock product.'; end if;
 perform public.record_stock_movement(v_company,v_venue,v_product,'wastage',-v_quantity,'Wastage: '||v_reason||case when v_note is not null and v_note<>'' then ' · '||v_note else '' end);
 insert into public.waste_records(company_id,venue_id,product_id,quantity,reason,cost_price_ex_vat,value_ex_vat,notes,photo_path,recorded_by)
 values(v_company,v_venue,v_product,v_quantity,v_reason,coalesce(v_cost,0),round(v_quantity*coalesce(v_cost,0),2),nullif(v_note,''),nullif(v_photo,''),v_user) returning id into v_id;
 return v_id;
end; $function$;
revoke all on function private.record_waste(jsonb) from public,anon,authenticated;
grant execute on function private.record_waste(jsonb) to authenticated;
