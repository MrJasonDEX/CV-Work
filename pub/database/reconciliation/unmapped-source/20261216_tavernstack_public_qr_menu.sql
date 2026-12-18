-- TavernStack Phase 14: public QR menus. Guest access is limited to published menu content.
create table if not exists public.venue_public_menus (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null,
 slug text not null unique check(slug ~ '^[a-z0-9][a-z0-9-]{2,59}$'),
 title text not null default 'Our menu', introduction text, is_published boolean not null default false,
 show_prices boolean not null default true, currency_code text not null default 'GBP' check(currency_code='GBP'),
 updated_by uuid references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade, unique(company_id,venue_id)
);
create table if not exists public.venue_public_menu_items (
 id uuid primary key default gen_random_uuid(), company_id uuid not null, venue_id uuid not null, menu_id uuid not null references public.venue_public_menus(id) on delete cascade,
 name text not null check(char_length(trim(name)) between 1 and 120), description text, category text not null default 'Food',
 price_inc_vat numeric(10,2) check(price_inc_vat is null or price_inc_vat>=0), allergens text[] not null default '{}', allergen_notes text,
 dietary_tags text[] not null default '{}', display_order integer not null default 0, is_available boolean not null default true,
 is_published boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(company_id,venue_id) references public.venues(company_id,id) on delete cascade
);
create index if not exists venue_public_menu_items_order_idx on public.venue_public_menu_items(menu_id,display_order);
alter table public.venue_public_menus enable row level security;
alter table public.venue_public_menu_items enable row level security;
revoke all on public.venue_public_menus,public.venue_public_menu_items from anon,authenticated;
grant select on public.venue_public_menus,public.venue_public_menu_items to anon,authenticated;
grant insert,update,delete on public.venue_public_menus,public.venue_public_menu_items to authenticated;
create policy public_menu_read on public.venue_public_menus for select to anon,authenticated using(is_published=true);
create policy public_menu_items_read on public.venue_public_menu_items for select to anon,authenticated using(is_published=true and is_available=true and exists(select 1 from public.venue_public_menus m where m.id=venue_public_menu_items.menu_id and m.is_published=true and m.company_id=venue_public_menu_items.company_id and m.venue_id=venue_public_menu_items.venue_id));
create policy public_menu_manage on public.venue_public_menus for all to authenticated using(private.can_access_venue(company_id,venue_id) and exists(select 1 from public.company_memberships cm where cm.company_id=venue_public_menus.company_id and cm.user_id=(select auth.uid()) and cm.role in('owner','admin','manager') and cm.status='active')) with check(private.can_access_venue(company_id,venue_id) and exists(select 1 from public.company_memberships cm where cm.company_id=venue_public_menus.company_id and cm.user_id=(select auth.uid()) and cm.role in('owner','admin','manager') and cm.status='active'));
create policy public_menu_items_manage on public.venue_public_menu_items for all to authenticated using(private.can_access_venue(company_id,venue_id) and exists(select 1 from public.company_memberships cm where cm.company_id=venue_public_menu_items.company_id and cm.user_id=(select auth.uid()) and cm.role in('owner','admin','manager') and cm.status='active')) with check(private.can_access_venue(company_id,venue_id) and exists(select 1 from public.company_memberships cm where cm.company_id=venue_public_menu_items.company_id and cm.user_id=(select auth.uid()) and cm.role in('owner','admin','manager') and cm.status='active'));