-- Phase 9: allergen declarations, Challenge 25 refusal records and personal alert read state.
alter table public.products add column if not exists allergens text[] not null default '{}';
alter table public.recipes add column if not exists allergens text[] not null default '{}';

create table if not exists public.challenge25_refusals (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 occurred_at timestamptz not null default now(),
 refusal_reason text not null check(refusal_reason in ('no_id','underage','failed_check','other')),
 outcome text not null default 'refused' check(outcome in ('refused','sale_cancelled','manager_called')),
 notes text,
 recorded_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create index if not exists challenge25_refusals_scope_idx on public.challenge25_refusals(workspace_id,venue_id,occurred_at desc);
alter table public.challenge25_refusals enable row level security;
revoke all on public.challenge25_refusals from anon,authenticated;
grant select,insert on public.challenge25_refusals to authenticated;
grant update on public.challenge25_refusals to authenticated;
drop policy if exists challenge25_refusals_read on public.challenge25_refusals;
create policy challenge25_refusals_read on public.challenge25_refusals for select to authenticated using(private.is_member(workspace_id));
drop policy if exists challenge25_refusals_insert on public.challenge25_refusals;
create policy challenge25_refusals_insert on public.challenge25_refusals for insert to authenticated with check(private.is_member(workspace_id) and recorded_by=(select auth.uid()));
drop policy if exists challenge25_refusals_manager_update on public.challenge25_refusals;
create policy challenge25_refusals_manager_update on public.challenge25_refusals for update to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));

create table if not exists public.notification_reads (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 alert_key text not null,
 read_at timestamptz not null default now(),
 unique(workspace_id,user_id,alert_key)
);
create index if not exists notification_reads_user_idx on public.notification_reads(workspace_id,user_id,read_at desc);
alter table public.notification_reads enable row level security;
revoke all on public.notification_reads from anon,authenticated;
grant select,insert,update,delete on public.notification_reads to authenticated;
drop policy if exists notification_reads_own on public.notification_reads;
create policy notification_reads_own on public.notification_reads for all to authenticated using(private.is_member(workspace_id) and user_id=(select auth.uid())) with check(private.is_member(workspace_id) and user_id=(select auth.uid()));
