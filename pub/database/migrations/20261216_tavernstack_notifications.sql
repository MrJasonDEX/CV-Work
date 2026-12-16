-- TavernStack Phase 12: personal notification inbox and delivery preferences.
create table if not exists public.user_notification_preferences (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null, user_id uuid not null references auth.users(id) on delete cascade,
 in_app_enabled boolean not null default true, email_enabled boolean not null default false, telegram_enabled boolean not null default false,
 quiet_hours_enabled boolean not null default false, quiet_hours_start time, quiet_hours_end time,
 alert_stock_low boolean not null default true, alert_waste boolean not null default true, alert_temperature boolean not null default true,
 alert_compliance boolean not null default true, alert_tasks boolean not null default true, alert_orders boolean not null default true,
 updated_at timestamptz not null default now(), unique(company_id,venue_id,user_id),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade,
 check((quiet_hours_enabled=false) or (quiet_hours_start is not null and quiet_hours_end is not null))
);
create table if not exists public.in_app_notifications (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null, user_id uuid not null references auth.users(id) on delete cascade,
 category text not null check(category in('stock','waste','temperature','compliance','task','order','system')),
 title text not null check(char_length(trim(title)) between 2 and 180), body text not null check(char_length(trim(body)) between 1 and 2000),
 action_url text, read_at timestamptz, created_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade, check(action_url is null or action_url like '/%')
);
create index if not exists in_app_notifications_user_idx on public.in_app_notifications(user_id,created_at desc) where read_at is null;
create table if not exists public.telegram_link_tokens (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null, user_id uuid not null references auth.users(id) on delete cascade,
 token_hash text not null unique, expires_at timestamptz not null, consumed_at timestamptz, created_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create table if not exists public.telegram_user_links (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null, user_id uuid not null references auth.users(id) on delete cascade,
 telegram_chat_id text not null, telegram_username text, linked_at timestamptz not null default now(), is_active boolean not null default true,
 unique(company_id,venue_id,user_id), unique(telegram_chat_id),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
alter table public.user_notification_preferences enable row level security;
alter table public.in_app_notifications enable row level security;
alter table public.telegram_link_tokens enable row level security;
alter table public.telegram_user_links enable row level security;
revoke all on public.user_notification_preferences,public.in_app_notifications,public.telegram_link_tokens,public.telegram_user_links from anon,authenticated;
grant select,insert,update,delete on public.user_notification_preferences,public.in_app_notifications to authenticated;
create policy notification_preferences_self on public.user_notification_preferences for all to authenticated using(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id)) with check(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id));
create policy in_app_notifications_self_select on public.in_app_notifications for select to authenticated using(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id));
create policy in_app_notifications_self_update on public.in_app_notifications for update to authenticated using(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id)) with check(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id));
create policy in_app_notifications_self_insert on public.in_app_notifications for insert to authenticated with check(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id));