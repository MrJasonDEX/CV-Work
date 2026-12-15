# BAR STOCK AI — UX research and design review

**Status:** working design direction; UI refinements are being implemented incrementally. This is not a claim that planned modules are live.

## External references reviewed

The supplied GitHub topic page currently surfaces a broad mix of business applications, CRM, inventory, billing, employee/task management and dashboards. It is useful for feature discovery, but not every repository is a suitable production UI foundation.

- [GitHub business-management topic (HTML)](https://github.com/topics/business-management?l=html) — discovery of business-management categories and workflow patterns.
- [Tabler](https://github.com/tabler/tabler) — open-source Bootstrap-based admin UI kit with a large component/page library, icon set, responsive layouts and light/dark themes. Strongest reference for navigation, page consistency and reusable components.
- [AdminKit](https://github.com/adminkit/adminkit) — Bootstrap 5 dashboard with plain JavaScript, responsive off-canvas sidebar and accessibility focus. Useful reference for the mobile navigation and accessible admin patterns.
- [Metis](https://metis.colorlib.com/) — Bootstrap 5.3 design system with dashboard, data tables, forms, calendar, file manager, messages, user management, orders and reports. Particularly useful for the breadth of a business workspace.

These are references for design patterns, not templates to paste wholesale into this project. BAR STOCK AI must retain its existing Supabase integration, static GitHub Pages deployment, modules and role checks.

## Design assessment

The existing product has useful operational functionality but its interface is still too close to a basic CRUD admin panel:
- Too many navigation items compete at the same visual level.
- The dashboard has several blocks but does not yet establish a strong "what needs attention first?" hierarchy.
- Emoji/glyph navigation looks inconsistent and less professional than a consistent icon family.
- Some page patterns are bespoke rather than shared components.
- Staff-facing workflows need fewer clicks and more obvious primary actions.
- The mobile sidebar needs to feel like a deliberate off-canvas navigation pattern, not a squeezed desktop menu.

## Design decisions

### Brand and visual language
- Warm brass accent, deep navy navigation, clean light work surface.
- High contrast, calm neutral backgrounds, restrained semantic colours for warning/success/danger.
- Bootstrap 5 grid and utilities, Bootstrap Icons, CSS design tokens.
- Consistent 8px spacing rhythm, 12–16px card radius, restrained shadows.
- Avoid excessive borders, gradients, decorative KPI cards and oversized empty panels.
- Use icons consistently and always pair important icons with visible text labels.

### Navigation
Organise by user intent rather than database table:
1. **Your day:** overview, shift checklist, handover, events.
2. **Stock & purchasing:** inventory, stocktake, movements, suppliers, create order, order history.
3. **Venue operations:** cellar/equipment, cleaning, safety/compliance, maintenance.
4. **Management:** operations reports.
5. **Administration:** staff approvals, activity history and workspace settings, shown only to authorised roles.

Future collaboration tools should be grouped under a Team area only when their screens and permissions actually exist. Do not show dead links or fake badges for features still on the roadmap.

### Dashboard
The dashboard should become an attention-led control centre:
- A compact welcome/context row with current shift status.
- A clear "Needs attention" queue: low stock, open handovers, overdue tasks, maintenance and pending access approvals.
- One primary next action based on the current shift.
- Today's events/functions and key operational notices.
- Recent activity lower on the page.
- Avoid financial/revenue metrics unless explicitly requested by the venue.

### Page patterns
- List pages: title + short explanation + one primary action; then search/filter toolbar; then table/cards; clear empty/loading/error states.
- Forms: group related fields, use helpful labels and validation beside the field, keep destructive actions visually separate.
- Status: use consistent semantic badges and human-readable labels.
- Tables: responsive horizontal scroll only within table container; sticky headers for long lists; useful row actions.
- Modals: short focused forms only; larger workflows use full page layouts.
- Feedback: toast for success, inline errors for validation, confirmation for destructive actions.

### Mobile and accessibility
- Off-canvas sidebar with a clear close affordance and backdrop.
- Large touch targets, no tiny icon-only controls for core tasks.
- Sticky page title/action area where helpful.
- No whole-page horizontal scrolling.
- Keyboard focus states, semantic headings, labelled inputs, reduced-motion support and adequate contrast.

## Implementation sequence

1. Reorganise navigation labels and replace inconsistent glyphs with Bootstrap Icons.
2. Establish reusable page header, action bar, card, table, form, badge and empty-state styles.
3. Redesign dashboard hierarchy around today's work and attention queue.
4. Standardise the highest-use staff flows: shift checks, handover, stocktake and order creation.
5. Improve mobile off-canvas navigation and responsive tables/forms.
6. Add dark mode only after light mode is consistent and contrast-tested.
7. Add Team Hub (announcements, chat, tasks and shared files) as a separate collaboration experience, backed by workspace-scoped data and permissions.

## Non-negotiable release checks

- Preserve existing data and Supabase workflows.
- Never add navigation links to unfinished pages.
- Validate each existing route and role after shared UI changes.
- Test at 360px mobile width, tablet and desktop.
- Do not deploy this development branch to the live Pages site without the agreed release process.
