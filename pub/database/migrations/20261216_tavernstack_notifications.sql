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
-- Server-generated in-app alerts. These functions are private and not callable by API roles.
create or replace function private.emit_venue_notification(p_company_id uuid,p_venue_id uuid,p_category text,p_title text,p_body text,p_action_url text default null,p_target_user uuid default null)
returns void language plpgsql security definer set search_path='' as $$
begin
 insert into public.in_app_notifications(company_id,venue_id,user_id,category,title,body,action_url)
 select p_company_id,p_venue_id,cm.user_id,p_category,p_title,p_body,p_action_url
 from public.company_memberships cm
 left join public.venue_memberships vm on vm.company_id=p_company_id and vm.venue_id=p_venue_id and vm.user_id=cm.user_id
 left join public.user_notification_preferences pref on pref.company_id=p_company_id and pref.venue_id=p_venue_id and pref.user_id=cm.user_id
 where cm.company_id=p_company_id and cm.status='active'
 and (p_target_user is not null and cm.user_id=p_target_user or p_target_user is null and (cm.role in('owner','admin') or vm.id is not null))
 and coalesce(pref.in_app_enabled,true)
 and case p_category when 'stock' then coalesce(pref.alert_stock_low,true) when 'waste' then coalesce(pref.alert_waste,true) when 'temperature' then coalesce(pref.alert_temperature,true) when 'compliance' then coalesce(pref.alert_compliance,true) when 'task' then coalesce(pref.alert_tasks,true) when 'order' then coalesce(pref.alert_orders,true) else true end;
end; $$;
revoke all on function private.emit_venue_notification(uuid,uuid,text,text,text,text,uuid) from public,anon,authenticated;
create or replace function private.notify_temperature_exception() returns trigger language plpgsql security definer set search_path='' as $$
begin if new.within_range=false then perform private.emit_venue_notification(new.company_id,new.venue_id,'temperature','Temperature outside limits',new.equipment_name||' recorded '||new.temperature_c::text||'°C. Corrective action: '||coalesce(new.corrective_action,'Not recorded.'),'/compliance'); end if; return new; end; $$;
revoke all on function private.notify_temperature_exception() from public,anon,authenticated;
drop trigger if exists temperature_exception_notify on public.temperature_logs;
create trigger temperature_exception_notify after insert on public.temperature_logs for each row execute function private.notify_temperature_exception();
create or replace function private.notify_compliance_issue() returns trigger language plpgsql security definer set search_path='' as $$
begin if new.result='issue_found' then perform private.emit_venue_notification(new.company_id,new.venue_id,'compliance','Compliance issue recorded',new.title||'. '||coalesce(new.corrective_action,new.details,'Review the compliance record.'),'/compliance'); end if; return new; end; $$;
revoke all on function private.notify_compliance_issue() from public,anon,authenticated;
drop trigger if exists compliance_issue_notify on public.compliance_checks;
create trigger compliance_issue_notify after insert on public.compliance_checks for each row execute function private.notify_compliance_issue();
create or replace function private.notify_waste_recorded() returns trigger language plpgsql security definer set search_path='' as $$
declare product_name text;
begin select name into product_name from public.stock_products where id=new.product_id and company_id=new.company_id; perform private.emit_venue_notification(new.company_id,new.venue_id,'waste','Stock waste recorded',coalesce(product_name,'Stock item')||': '||new.quantity::text||' wasted. Recorded value '||coalesce(new.value_ex_vat,0)::text||' GBP ex VAT.','/invoices-waste'); return new; end; $$;
revoke all on function private.notify_waste_recorded() from public,anon,authenticated;
drop trigger if exists waste_recorded_notify on public.waste_records;
create trigger waste_recorded_notify after insert on public.waste_records for each row execute function private.notify_waste_recorded();
create or replace function private.notify_low_stock() returns trigger language plpgsql security definer set search_path='' as $$
declare product_name text;
begin if new.quantity<=new.reorder_level and (tg_op='INSERT' or old.quantity>old.reorder_level) then select name into product_name from public.stock_products where id=new.product_id and company_id=new.company_id; perform private.emit_venue_notification(new.company_id,new.venue_id,'stock','Low stock alert',coalesce(product_name,'A stock item')||' has reached its reorder level ('||new.quantity::text||' remaining).','/stock'); end if; return new; end; $$;
revoke all on function private.notify_low_stock() from public,anon,authenticated;
drop trigger if exists low_stock_notify on public.venue_stock;
create trigger low_stock_notify after insert or update of quantity on public.venue_stock for each row execute function private.notify_low_stock();
create or replace function private.notify_task_assigned() returns trigger language plpgsql security definer set search_path='' as $$
begin if new.assigned_to is not null and (tg_op='INSERT' or old.assigned_to is distinct from new.assigned_to) then perform private.emit_venue_notification(new.company_id,new.venue_id,'task','Task assigned to you',new.title||coalesce('. Due: '||new.due_at::text,''),'/operations',new.assigned_to); end if; return new; end; $$;
revoke all on function private.notify_task_assigned() from public,anon,authenticated;
drop trigger if exists task_assigned_notify on public.operational_tasks;
create trigger task_assigned_notify after insert or update of assigned_to on public.operational_tasks for each row execute function private.notify_task_assigned();

-- Personal inbox access: users can only see and update their own venue-scoped notifications.
grant select,insert,update,delete on public.in_app_notifications to authenticated;
create policy in_app_notifications_self_select on public.in_app_notifications for select to authenticated using(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id));
create policy in_app_notifications_self_insert on public.in_app_notifications for insert to authenticated with check(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id));
create policy in_app_notifications_self_update on public.in_app_notifications for update to authenticated using(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id)) with check(user_id=(select auth.uid()) and private.can_access_venue(company_id,venue_id));
