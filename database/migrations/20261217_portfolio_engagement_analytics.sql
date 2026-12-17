alter table public.cv_analytics_events
  drop constraint if exists cv_analytics_events_event_name_check;
alter table public.cv_analytics_events
  add constraint cv_analytics_events_event_name_check
  check (event_name in ('page_view','section_view','project_view','cv_download','project_click','contact_click'));
drop policy if exists "Visitors record anonymous portfolio events" on public.cv_analytics_events;
create policy "Visitors record anonymous portfolio events" on public.cv_analytics_events for insert to anon, authenticated
with check (
  event_name in ('page_view','section_view','project_view','cv_download','project_click','contact_click')
  and length(page_path) between 1 and 240
  and (referrer_domain is null or length(referrer_domain) <= 180)
);