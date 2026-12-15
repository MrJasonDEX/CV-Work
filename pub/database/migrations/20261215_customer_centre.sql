create table if not exists public.support_tickets (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete set null,
 created_by uuid not null references auth.users(id),
 subject text not null check(length(trim(subject)) between 3 and 180),
 category text not null default 'general',
 message text not null check(length(trim(message))>=5),
 priority text not null default 'normal' check(priority in ('low','normal','high','urgent')),
 status text not null default 'open' check(status in ('open','in_progress','waiting_customer','resolved','closed')),
 admin_reply text,
 replied_by uuid references auth.users(id),
 replied_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 closed_at timestamptz
);
create index if not exists support_tickets_workspace_date_idx on public.support_tickets(workspace_id,created_at desc);
create index if not exists support_tickets_created_by_idx on public.support_tickets(created_by);
alter table public.support_tickets enable row level security;
grant select,insert,update on public.support_tickets to authenticated;
drop policy if exists support_tickets_read on public.support_tickets;
create policy support_tickets_read on public.support_tickets for select to authenticated using((created_by=(select auth.uid()) and private.is_member(workspace_id)) or private.is_platform_admin());
drop policy if exists support_tickets_insert on public.support_tickets;
create policy support_tickets_insert on public.support_tickets for insert to authenticated with check(private.is_member(workspace_id) and created_by=(select auth.uid()) and status='open' and admin_reply is null);
drop policy if exists support_tickets_admin_update on public.support_tickets;
create policy support_tickets_admin_update on public.support_tickets for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());

create table if not exists public.product_ideas (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 5 and 160),
 description text not null check(length(trim(description)) between 10 and 3000),
 category text not null default 'general',
 status text not null default 'submitted' check(status in ('submitted','under_review','planned','in_progress','released','declined')),
 submitted_by uuid not null references auth.users(id),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists product_ideas_status_date_idx on public.product_ideas(status,created_at desc);
alter table public.product_ideas enable row level security;
grant select,insert,update on public.product_ideas to authenticated;
drop policy if exists product_ideas_read on public.product_ideas;
create policy product_ideas_read on public.product_ideas for select to authenticated using(private.is_platform_admin() or (private.is_member(workspace_id) and (submitted_by=(select auth.uid()) or private.has_role(workspace_id,array['owner','admin','manager']))));
drop policy if exists product_ideas_insert on public.product_ideas;
create policy product_ideas_insert on public.product_ideas for insert to authenticated with check(private.is_member(workspace_id) and submitted_by=(select auth.uid()));
drop policy if exists product_ideas_admin_update on public.product_ideas;
create policy product_ideas_admin_update on public.product_ideas for update to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());

create table if not exists public.product_idea_votes (
 id uuid primary key default gen_random_uuid(),
 idea_id uuid not null references public.product_ideas(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 unique(idea_id,user_id)
);
alter table public.product_idea_votes enable row level security;
grant select,insert,delete on public.product_idea_votes to authenticated;
drop policy if exists product_idea_votes_read on public.product_idea_votes;
create policy product_idea_votes_read on public.product_idea_votes for select to authenticated using(exists(select 1 from public.product_ideas i where i.id=idea_id));
drop policy if exists product_idea_votes_insert on public.product_idea_votes;
create policy product_idea_votes_insert on public.product_idea_votes for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.product_ideas i where i.id=idea_id and (private.is_platform_admin() or private.is_member(i.workspace_id))));
drop policy if exists product_idea_votes_delete on public.product_idea_votes;
create policy product_idea_votes_delete on public.product_idea_votes for delete to authenticated using(user_id=(select auth.uid()));

create table if not exists public.product_updates (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 body text not null,
 category text not null default 'improvement',
 published boolean not null default false,
 published_at timestamptz,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
create index if not exists product_updates_published_idx on public.product_updates(published,published_at desc);
alter table public.product_updates enable row level security;
grant select,insert,update,delete on public.product_updates to authenticated;
drop policy if exists product_updates_read on public.product_updates;
create policy product_updates_read on public.product_updates for select to authenticated using(published or private.is_platform_admin());
drop policy if exists product_updates_admin on public.product_updates;
create policy product_updates_admin on public.product_updates for all to authenticated using(private.is_platform_admin()) with check(private.is_platform_admin());
