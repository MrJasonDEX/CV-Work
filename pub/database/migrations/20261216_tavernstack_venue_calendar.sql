-- TavernStack Phase 11: venue calendar and daily briefing source events.
create table if not exists public.venue_calendar_events (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 title text not null check(char_length(trim(title)) between 2 and 160),
 event_type text not null default 'venue_event' check(event_type in('public_holiday','venue_event','supplier_delivery','maintenance','staff','other')),
 event_date date not null, starts_at time, ends_at time, is_all_day boolean not null default false,
 notes text, created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 check(ends_at is null or starts_at is null or ends_at>starts_at)
);
create index if not exists venue_calendar_events_date_idx on public.venue_calendar_events(company_id,venue_id,event_date);
alter table public.venue_calendar_events enable row level security;
revoke all on public.venue_calendar_events from anon,authenticated;
grant select,insert,update,delete on public.venue_calendar_events to authenticated;
create policy venue_calendar_events_select on public.venue_calendar_events for select to authenticated using(private.can_access_venue(company_id,venue_id));
create policy venue_calendar_events_insert on public.venue_calendar_events for insert to authenticated with check(private.can_access_venue(company_id,venue_id) and created_by=(select auth.uid()));
create policy venue_calendar_events_update on public.venue_calendar_events for update to authenticated using(private.can_access_venue(company_id,venue_id) and (private.has_company_role(company_id,array['owner','admin','manager']) or created_by=(select auth.uid()))) with check(private.can_access_venue(company_id,venue_id) and (private.has_company_role(company_id,array['owner','admin','manager']) or created_by=(select auth.uid())));
create policy venue_calendar_events_delete on public.venue_calendar_events for delete to authenticated using(private.has_company_role(company_id,array['owner','admin','manager']) and private.can_access_venue(company_id,venue_id));