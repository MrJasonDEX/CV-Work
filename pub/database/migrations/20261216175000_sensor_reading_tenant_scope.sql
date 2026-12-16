-- Ensure a temperature reading can only reference a sensor from the same venue and workspace.
create unique index if not exists cellar_sensor_tokens_workspace_venue_id_uidx on public.cellar_sensor_tokens(workspace_id,venue_id,id);
do $$ begin
 if not exists(select 1 from pg_constraint where conname='cellar_temperature_logs_sensor_scope_fkey') then
  alter table public.cellar_temperature_logs add constraint cellar_temperature_logs_sensor_scope_fkey foreign key(workspace_id,venue_id,sensor_id) references public.cellar_sensor_tokens(workspace_id,venue_id,id);
 end if;
end $$;
