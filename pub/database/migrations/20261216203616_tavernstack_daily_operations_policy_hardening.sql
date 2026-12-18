-- Preserve record ownership on updates: only the original author or a venue manager may edit.
do $$
declare t text; owner_col text;
begin
 foreach t in array array['shift_checklists','shift_checklist_runs','handover_notes','maintenance_requests','operational_tasks','incident_records','cashup_records'] loop
  owner_col := case t when 'shift_checklist_runs' then 'started_by' when 'maintenance_requests' then 'reported_by' when 'incident_records' then 'reported_by' when 'cashup_records' then 'completed_by' else 'created_by' end;
  execute format('drop policy if exists %I on public.%I',t||'_venue_update',t);
  execute format('create policy %I on public.%I for update to authenticated using (private.can_access_venue(company_id,venue_id) and (private.has_company_role(company_id,array[''owner'',''admin'',''manager'']) or %I=(select auth.uid()))) with check (private.can_access_venue(company_id,venue_id) and (private.has_company_role(company_id,array[''owner'',''admin'',''manager'']) or %I=(select auth.uid())))',t||'_venue_update',t,owner_col,owner_col);
 end loop;
end $$;