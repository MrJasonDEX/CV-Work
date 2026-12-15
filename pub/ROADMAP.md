# BAR STOCK AI — Build roadmap

This roadmap keeps the static GitHub Pages frontend separate from deliberate database work. The app must remain usable on mobile and must not expose service-role keys.

## Built on the current verified schema

- Stock catalogue, stock levels, stocktake and stock movements.
- Wednesday beer and Sunday spirit order builder.
- Supplier directory, product-to-supplier assignment and supplier-specific order filtering.
- Notepad count importer with exact matching and duplicate/unmatched warnings.
- Previous-order reuse: load the latest saved order for the same cycle and supplier into the order form without saving or receiving it.
- Order history with supplier names.
- Opening/day/closing shifts with stage-specific required tasks.
- Shift handovers with status progression and search/priority/status filters.
- Maintenance reporting, assignment and completion tracking.
- Events diary search, event-type and upcoming/all/past date filters, plus corrected event deletion lookup.
- Events and functions diary with manager-controlled editing.
- Cellar/equipment, safety/compliance and cleaning/hygiene checklists.
- Date-filtered operations reports.
- Admin-only audit history and best-effort activity logging.

## UX research and design review\n\n- External UI references, design assessment and implementation sequence: [UX research and design review](UX_RESEARCH_AND_DESIGN.md).\n\n## Product experience and collaboration direction\n\n- Bootstrap 5 visual refresh and responsive design system: see [UX and platform direction](UX_AND_PLATFORM_DIRECTION.md).\n- Planned workspace areas include announcements, team chat, shared tasks and documents alongside rota and venue operations. These are roadmap items, not yet live features.\n\n## Next features that need a reviewed database migration

These should not be simulated with browser-only storage or hidden inside free-text notes.

1. **Staff rota and availability**
   - Planned shifts, start/end times, assigned team member, role/position, breaks, publish status and change history.
   - Staff availability, time-off requests, approval workflow and clash checks.
   - Manager-only rota editing; staff read their published rota and manage their own availability.

2. **Structured cellar and temperature records**
   - Separate readings for cellar, bar fridges, freezers and other monitored equipment.
   - Timestamp, location/equipment, measured value, unit, recorded by, out-of-range flag, corrective action and follow-up.
   - Configurable venue limits rather than hard-coded legal thresholds.

3. **Incident, refusal and accident register**
   - Restricted access, incident type, date/time, location, factual description, actions taken, manager review and follow-up.
   - Keep personal data to the minimum required and do not expose sensitive reports to every staff account.

4. **Safe delivery receiving**
   - Actual quantity received per line, short/damaged/missing item notes and delivery reference.
   - A single transactional database operation that records stock movements and marks the order received atomically.
   - Idempotency protection so retrying after a connection drop cannot add the same delivery twice.

5. **Supplier delivery schedules and documents**
   - Order cut-off days, delivery days, contact history, invoice/delivery-note attachments and discrepancy follow-up.
   - Private file storage with workspace-scoped access policies.

6. **Notifications and reminders**
   - Upcoming functions, open handovers, overdue maintenance, uncompleted shift checks and rota changes.
   - User preferences and notification delivery history; avoid sending duplicate alerts.

7. **Training and licence register**
   - Training items, completion/expiry dates, evidence documents, manager verification and renewal reminders.
   - Restricted document access and a clear audit trail.

## Safety and release rules

- Do not apply schema or RLS changes to production without a reviewed migration and explicit release decision.
- Every new table must have RLS enabled, workspace-scoped policies and least-privilege access.
- Any operation that changes stock and order state together must be atomic and retry-safe.
- Keep the original root `stock.html` unchanged until the replacement has been tested end-to-end.
- Keep the development branch and pull request separate from the live GitHub Pages deployment.
- Automated syntax and static checks are necessary but do not replace browser testing with real staff accounts and realistic test data.
