# TavernStack

A pub-only operating system for independent UK pubs and multi-venue pub groups.

## Product scope

TavernStack is focused exclusively on pub and hospitality operations within pubs. It is not a generic business-management platform and does not include unrelated industry products.

Core areas include stock control and purchasing, stocktakes, cellar and keg tracking, menu costing, EPOS sales analysis, rotas and people, daily shift operations, compliance, reporting, events and multi-venue management.

## Structure

- `index.html` — public TavernStack website and demo request form
- `app/` — authenticated pub management panel and page composition
- `assets/` — styles, icons and static assets
- `database/migrations/` — versioned database changes
- `supabase/functions/` — server-side Edge Functions
- `tests/` — automated checks

## Development principles

1. Build for real pub workflows, not generic business abstractions.
2. Keep pages, pub domain modules, data access and shared UI separate.
3. Enforce permissions in the database and server, not only by hiding interface controls.
4. Support independent venues and multi-pub companies from the start.
5. Use accessible, responsive layouts with clear task hierarchy and a dark, understated gold-accented interface.
6. Keep the public website separate from the signed-in management panel.

## Entry points

- Public website: `/pub/`
- Management panel: `/pub/app/`

No build step is required for the vanilla JavaScript module architecture.
