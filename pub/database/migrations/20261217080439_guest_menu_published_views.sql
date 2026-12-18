-- Public QR menu views expose only explicitly published menus and available items.
-- security_invoker preserves the underlying tables' RLS policies.
create or replace view public.guest_published_menus
with (security_invoker = true)
as select id, slug, title, introduction, show_prices, currency_code
from public.venue_public_menus where is_published = true;

create or replace view public.guest_published_menu_items
with (security_invoker = true)
as select i.id, i.menu_id, i.name, i.description, i.category, i.price_inc_vat,
i.allergens, i.dietary_tags, i.display_order
from public.venue_public_menu_items i
join public.venue_public_menus m on m.id=i.menu_id and m.company_id=i.company_id and m.venue_id=i.venue_id
where m.is_published=true and i.is_published=true and i.is_available=true;

grant select on public.guest_published_menus to anon, authenticated;
grant select on public.guest_published_menu_items to anon, authenticated;