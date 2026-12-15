# BAR STOCK AI — UX and wider platform direction

**Status:** design direction for the next development passes. This document does not claim that planned features are implemented.

## Product direction

BAR STOCK AI should feel like a modern hospitality operations workspace, not a collection of unrelated admin screens. The core experience should help a team answer three questions quickly:

1. What needs attention right now?
2. What does my team need to do next?
3. Where do I go to communicate, record or resolve it?

## Visual system

- Bootstrap 5.3 foundation, with a small venue-specific design layer.
- Light, high-contrast working canvas with a deep navy navigation rail and restrained brass accent.
- Consistent cards, buttons, badges, forms, tables, empty states and modal patterns.
- Responsive navigation: persistent sidebar on desktop, slide-in navigation on mobile.
- Sticky page header, clear page title, date context and refresh action.
- Mobile-first controls with comfortable touch targets and horizontally scrollable data tables.
- Keyboard focus states and reduced-motion support.
- Avoid emoji as the primary icon system; use a consistent icon set.
- Use plain language and show the next useful action, not just raw data.

## Information architecture

### Today
- Dashboard and attention queue
- Shift checklist and handover
- Events and functions
- Announcements

### Stock
- Inventory and stocktake
- Stock movements
- Supplier directory
- Create order and order history
- Delivery receiving and discrepancies

### Team
- Staff directory and roles
- Rota and availability
- Time-off requests
- Team chat rooms and direct messages
- Announcements and read acknowledgements
- Training and licence renewals

### Venue operations
- Cleaning and hygiene
- Cellar and equipment
- Temperature records
- Maintenance and repairs
- Safety, incidents and refusal records
- Opening/day/closing checklists

### Management
- Reports and activity history
- Shared documents and policies
- Tasks and recurring routines
- Settings, workspace members and permissions

Only show management and sensitive sections to roles authorised to use them.

## Collaboration features

### Team chat
- Workspace channels such as General, Bar Team, Kitchen, Cellar, Events and Management.
- Direct messages only where the venue's staff privacy policy permits them.
- Message timestamps, sender identity, unread counts, mentions and search.
- Pin important messages and convert a message into a task or handover.
- Attachments stored privately with workspace-scoped access.
- Clear retention and moderation controls; do not treat chat as the official incident or compliance record.

### Announcements
- Manager-published notices with priority, audience, publish/expiry dates and acknowledgement tracking.
- A dashboard card for unread or urgent notices.
- Keep announcement history auditable.

### Shared work
- Assignable tasks with owner, due date, priority, status, checklist and comments.
- Recurring routines for cleaning, maintenance and venue opening/closing.
- Shared document library for policies, supplier documents and training evidence, with private storage and role-based access.

## Data and security principles

- Do not build chat, rota or task collaboration on localStorage; use authenticated workspace-scoped database records.
- Enable RLS on every new table and test cross-workspace isolation.
- Staff should only see channels, messages, documents and staff data permitted by their role.
- Incident and personal records require stricter access than general team chat.
- Attachments must use private storage and short-lived authorised access.
- Log administrative actions, message moderation, publication and permission changes.
- Do not store secrets or service-role credentials in the browser.

## Delivery sequence

1. Apply and validate the visual system without changing existing data workflows.
2. Improve navigation and dashboard hierarchy; add responsive page patterns and reusable components.
3. Add announcements and task centre after reviewing schema and permissions.
4. Add staff rota and availability.
5. Add chat channels and direct messages with RLS, unread state and moderation.
6. Add document library, training and licence records.
7. Continue with structured temperature, incident and safe delivery workflows.

## Acceptance checks

- Existing stock, order, supplier and operations flows still work.
- All existing routes remain reachable for their authorised roles.
- No horizontal page overflow at phone widths; tables may scroll inside their own container.
- Navigation remains usable with touch and keyboard.
- Forms show clear labels, validation feedback and disabled/loading states.
- No feature is presented as live until its database, permissions, UI and tests are complete.
