-- Associate sensor readings with the configured sensor while retaining an accountable creator.
alter table public.cellar_temperature_logs add column if not exists sensor_id uuid references public.cellar_sensor_tokens(id) on delete set null;
