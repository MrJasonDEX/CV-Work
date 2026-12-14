# BAR STOCK AI — Pub workspace

This directory is the application root for the Chapmans Bar operations workspace.

## Runtime

- Hosted as a static GitHub Pages site.
- Supabase browser client uses the existing publishable key and existing project.
- No server-side secrets belong in this directory.
- The original standalone application remains at the repository root as a rollback copy until the migration is accepted.

## Live application

- **Published URL:** https://mrjasondex.github.io/CV-Work/pub/
- The first BAR STOCK AI pub workspace release is deployed through GitHub Pages. The deployment workflow completed successfully on the current main commit.
- The original standalone stock app remains available at https://mrjasondex.github.io/CV-Work/stock.html as a rollback route; it has not been overwritten.

## Current application state

- `index.html` is the application shell.
- `assets/css/main.css` contains the responsive visual system: Bootstrap 5.3.3, Bootstrap Icons, refined dark workspace styling, mobile navigation, accessible focus states, improved forms, cards and tables. The original application behaviours and DOM handler IDs are preserved.
- `assets/js/app.js` contains the original application logic, extracted without feature rewrites.
- The stock, order, shift checklist, handover, team and settings core remains in `assets/js/app.js`; standalone operational departments are extracted into their own modules.
- `modules/events/events.js` adds the venue diary on the existing `ops_events` table, with manager-only create, edit and delete actions.
- `modules/maintenance/maintenance.js` owns maintenance reporting, manager assignment and status progression using verified `ops_maintenance` fields.
- `modules/suppliers/suppliers.js` adds a supplier directory using the verified `suppliers` table, with contact details, notes, product/order link counts and guarded deletion.
- Inventory products can now be assigned to a supplier, supplier names appear in the inventory list, and the order builder can filter a beer/spirit order to one supplier and save the supplier relationship on the order.
- `modules/shift-book/handover.js` owns the shift book, searchable handover history, priority/status filters and manager status progression on the existing `ops_handover_notes` table.
- `modules/cellar/cellar.js` gives cellar checks their own view, backed by the existing `ops_tasks` and `ops_task_checks` tables.
- `modules/compliance/compliance.js` gives safety reminders their own view, also backed by the existing shift task/check records.
- `modules/cleaning/cleaning.js` adds daily cleaning and hygiene checks, backed by the same shift task/check records and venue cleaning/COSHH guidance.
- `modules/audit/audit.js` provides an admin-only activity history using the existing `audit_log` table.
- `modules/reports/operations.js` provides date-filtered operational reports for shifts, checklist completion, handovers, maintenance, events and stock movement counts, without stock valuation. Key supplier, product, order, event, handover, maintenance and shift actions are recorded best-effort without blocking the underlying action.
- The daily checklist now includes cellar/equipment, safety and cleaning reminders. Staff choose opening, day or closing when starting a shift, and the checklist only shows tasks for that stage plus all-shift tasks. Task editors use the database-supported opening/day/closing/all stages.

## Safe development rules

1. Do not change database schema or policies as part of a front-end file move.
2. Do not remove or rename existing DOM IDs, inline handler functions, RPC names, table names or column names without a compatibility migration.
3. Split JavaScript only after adding explicit exports or a stable namespace and testing every inline handler.
4. Build new operational modules against verified existing database tables. If a module needs new tables, prepare and review a separate migration; never silently assume columns exist.
5. Keep all changes on the migration branch until login and the critical workflows have been tested.
6. Keep service-role and secret keys out of browser code. The publishable key is the only browser key.

## Planned departments

- Overview and alerts
- Inventory and stocktake
- Supplier orders, notepad stock-count import and delivery receiving
- Daily operations and shift checklists
- Shift handover and maintenance
- Cellar and equipment records
- Staff hub and approvals
- Compliance records
- Events and functions

The first goal is a safe, behaviour-preserving migration. Feature work follows in small, reviewable increments. See [ROADMAP.md](ROADMAP.md) for the remaining management departments and the database work they require.
