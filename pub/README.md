# TavernStack

A modular pub operations platform. The management panel is built first; the public marketing site will be added only after the product and its workflows are established.

## Structure

- `app/` — authenticated management panel and page composition
- `assets/` — styles, icons and static assets
- `database/migrations/` — versioned database changes
- `supabase/functions/` — server-side Edge Functions
- `tests/` — automated checks

## Development principles

1. Keep pages, domain modules, data access and shared UI separate.
2. Keep Supabase access behind the data layer; pages must not issue ad-hoc database queries.
3. Enforce permissions in the database and server, not only by hiding interface controls.
4. Design for multiple companies and venues from the start.
5. Use accessible, responsive layouts with readable contrast and clear task hierarchy.
6. Keep the public homepage separate from the signed-in panel.

## Entry point

Open `app/index.html` through GitHub Pages. No build step is required for the initial vanilla JavaScript module architecture.
