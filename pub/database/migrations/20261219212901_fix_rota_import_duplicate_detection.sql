create or replace function public.import_rota_shifts(p_workspace_id uuid,p_shifts jsonb)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_shift jsonb; v_staff uuid; v_start timestamptz; v_end timestamptz; v_ordinal bigint; v_count integer:=0;
begin
  if auth.uid() is null or not private.has_workspace_role(p_workspace_id,array['owner','admin','manager']) then raise exception 'not_authorized' using errcode='42501'; end if;
  if p_shifts is null or jsonb_typeof(p_shifts)<>'array' or jsonb_array_length(p_shifts)=0 or jsonb_array_length(p_shifts)>500 then raise exception 'invalid_rota_import' using errcode='22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_workspace_id::text,7220));
  for v_shift,v_ordinal in select value,ordinality from jsonb_array_elements(p_shifts) with ordinality loop
    begin v_staff:=(v_shift->>'staff_user_id')::uuid;v_start:=(v_shift->>'starts_at')::timestamptz;v_end:=(v_shift->>'ends_at')::timestamptz;
    exception when others then raise exception 'invalid_shift_datetime_or_staff_id' using errcode='22023'; end;
    if v_start is null or v_end is null or v_end<=v_start or pg_catalog.length(coalesce(v_shift->>'role_label',''))>120 or pg_catalog.length(coalesce(v_shift->>'notes',''))>2000 then raise exception 'invalid_shift_details' using errcode='22023'; end if;
    if not exists(select 1 from public.workspace_members wm where wm.workspace_id=p_workspace_id and wm.user_id=v_staff and wm.status='active') then raise exception 'shift_staff_not_active_member' using errcode='22023'; end if;
    if exists(select 1 from public.staff_shifts ss where ss.workspace_id=p_workspace_id and ss.staff_user_id=v_staff and ss.status<>'cancelled' and ss.starts_at<v_end and ss.ends_at>v_start) then raise exception 'rota_import_conflicts_with_existing_shift' using errcode='23P01'; end if;
    if exists(select 1 from jsonb_array_elements(p_shifts) with ordinality other_row(value,ordinality) where other_row.ordinality<>v_ordinal and (other_row.value->>'staff_user_id')::uuid=v_staff and (other_row.value->>'starts_at')::timestamptz<v_end and (other_row.value->>'ends_at')::timestamptz>v_start) then raise exception 'rota_import_contains_overlapping_shifts' using errcode='23P01'; end if;
  end loop;
  for v_shift in select value from jsonb_array_elements(p_shifts) loop
    insert into public.staff_shifts(workspace_id,staff_user_id,starts_at,ends_at,role_label,notes,status,created_by)
    values(p_workspace_id,(v_shift->>'staff_user_id')::uuid,(v_shift->>'starts_at')::timestamptz,(v_shift->>'ends_at')::timestamptz,nullif(pg_catalog.btrim(v_shift->>'role_label'),''),nullif(pg_catalog.btrim(v_shift->>'notes'),''),'scheduled',auth.uid());
    v_count:=v_count+1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.import_rota_shifts(uuid,jsonb) from public,anon;
grant execute on function public.import_rota_shifts(uuid,jsonb) to authenticated;
