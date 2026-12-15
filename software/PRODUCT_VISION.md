# BAR STOCK AI — Product vision and feature strategy

**Date:** 15 December 2026  
**Status:** Strategic product proposal; features below are not claims of current availability.

## Product vision

BAR STOCK AI should become the operating platform for independent hospitality businesses and multi-site groups. A company creates an organisation, adds venues, invites its management team and lets staff join through secure invitations or owner-controlled venue codes. Each person gets one account and only the permissions and venue access assigned to them.

The product should make daily operations easier for staff, give managers a clear picture of their shift, and give owners reliable visibility across their company.

## Product principles

1. **Mobile-first for the floor:** Staff should complete routine tasks quickly on a phone, including with one hand.
2. **One source of truth:** Stock, suppliers, orders, shifts, handovers, events and tasks should share consistent records.
3. **Company and venue hierarchy:** Support one company with one or many venues, and users with different roles at different venues.
4. **Secure by default:** Database-enforced tenant and role access; no reliance on hidden buttons or browser-side filtering.
5. **Automation with approval:** AI can prepare, explain and recommend; humans approve consequential actions.
6. **Evidence and accountability:** Operational sign-offs, audit trails, corrections and timestamps must be attributable and trustworthy.
7. **Self-service growth:** Companies should be able to register, configure, invite staff, add venues, subscribe and manage accounts without founder intervention.
8. **Honest product claims:** Only shipped and tested capabilities are advertised as available.

## Product areas

### A. Company and multi-venue management

- Organisation registration and profile.
- Organisation owner, delegated administrators and billing contacts.
- Multiple venue workspaces per company.
- Venue switcher and company overview.
- Company-wide templates, announcements and reporting.
- Venue-specific managers and staff.
- A user may belong to multiple organisations and venues, with different scoped roles.
- Company onboarding wizard and venue setup templates.

### B. Staff access and team

- Email invitations bound to an email address, role and venue.
- Owner-controlled company join codes and venue-specific join codes.
- Approval-required or restricted instant staff joining.
- Expiring, revocable, rate-limited and usage-limited codes.
- Staff directory, profiles and emergency contacts.
- Availability, leave, rota, shift swaps and shift acknowledgements.
- Clock-in/out and approved timesheet exports.
- Training, licences, certificates and document acknowledgements.
- Announcements, team channels, direct messages and read receipts.

### C. Stock and purchasing

- Fast stocktake with keyboard, barcode and optional voice entry.
- Product catalogue, categories, units, pack sizes and supplier mappings.
- Supplier price lists and delivery schedules.
- Draft purchase orders and order approval.
- Delivery receiving, partial deliveries, shortages and discrepancies.
- Stock movements, wastage, transfers and adjustments with reason codes.
- Stock variance and usage analysis.
- Demand forecasts based on historical usage, events and seasonality.
- Multi-venue purchasing and shared supplier agreements as a later tier.

### D. Venue operations

- Opening, daytime and closing routines.
- Shift handover and management logbook.
- Cleaning and hygiene schedules.
- Cellar, equipment and maintenance checks.
- Temperature records and corrective actions.
- Incident, accident and near-miss reporting with restricted access.
- Fire, equipment and premises inspection schedules.
- Event/function planning, staffing and preparation lists.
- Supplier delivery and document records.

These features support recordkeeping and reminders; they do not replace formal statutory duties, professional inspection, training or venue-specific procedures.

### E. Reporting and owner intelligence

- Company dashboard with venue-level drill-down.
- Stock variance, wastage and purchasing trends.
- Task completion, overdue checks and maintenance ageing.
- Staff hours and rota coverage.
- Supplier delivery performance.
- Event readiness and operational workload.
- Audit trail and export.
- AI-generated summaries with source links and clear uncertainty.
- Role-aware dashboards: staff see their shift, managers see their venue, owners see the company.

### F. AI assistant and automation

- Ask natural-language questions about permitted venue/company records.
- Summarise handovers, incidents and outstanding actions.
- Prepare suggested orders for review.
- Highlight anomalies in stock and operational records.
- Forecast busy periods and staffing demand when sufficient reliable data exists.
- Create draft tasks from approved event plans.
- Remind responsible users of upcoming deadlines.
- Never silently approve purchases, alter permissions, falsify sign-offs or submit statutory records.

### G. Commercial platform

- Self-service organisation registration.
- Trial and onboarding wizard.
- Venue and staff import templates.
- Subscription tiers based on venue count and capability, with pricing validated through pilots.
- Server-verified entitlements and signed, idempotent payment webhooks.
- Customer billing portal, invoices, cancellation and failed-payment recovery.
- In-app help, support requests and service-status page.
- Data export, account deletion and tested backup/restore.
- Privacy notice, terms, data-processing terms and UK GDPR operations.

## Differentiating experiences

### Staff: My Shift
A single mobile screen showing next shift, clock-in state, assigned duties, checklist progress, announcements, handover and tasks requiring acknowledgement.

### Manager: Venue Command
A live operational view showing today's staffing, opening status, stock/order tasks, events, outstanding handovers, maintenance and compliance reminders.

### Owner: Company Overview
A multi-venue view with attention alerts, venue comparisons, purchasing overview, staffing coverage, operational trends and company-wide announcements.

### AI: Ask BAR STOCK AI
A permission-aware assistant that answers questions from the user's authorised company/venue data and links back to the underlying records. It should clearly distinguish recorded facts from estimates and suggestions.

## Suggested packaging

Pricing and feature gates must be validated with real operators; these are packaging concepts, not published prices.

- **Single Venue:** core stock, purchasing, shifts and venue operations.
- **Multi-Venue:** company dashboard, shared templates, central purchasing and group reports.
- **Advanced:** rota, time records, advanced analytics and expanded automation.
- **Enterprise:** custom controls, integrations, onboarding support and negotiated limits.

Avoid charging per staff login as the primary model because it discourages adoption across the whole team. A base company subscription with venue tiers and optional advanced modules may be easier for operators to understand.

## Prioritised delivery plan

### Priority 0 — Make the existing product trustworthy
- Reconcile every application query with the actual Supabase schema.
- Fix current access-request and invitation gaps.
- Enforce role permissions in RLS/server-side functions.
- Add direct API security tests for anonymous, staff, manager, admin and owner roles.
- Test current stock, supplier, order, shift, handover, maintenance and reporting flows.
- Add safe backup/export and recovery procedures.

### Priority 1 — Multi-company foundation
- Organisation and venue data model.
- Migrate the current pilot workspace into one organisation with one venue.
- Organisation membership and venue-scoped membership.
- Multi-venue user selection and switching.
- Company owner/admin and venue manager scopes.
- RLS isolation and adversarial tests.

### Priority 2 — Join, invitation and onboarding
- Email invitations.
- Company join codes and venue join codes.
- Owner-controlled approval or restricted instant staff joining.
- Pending requests and approval queue.
- Venue creation wizard, CSV import and sample/demo data.
- Staff onboarding and role-aware first-login experience.

### Priority 3 — Everyday adoption
- My Shift mobile experience.
- Rota, availability and leave.
- Team announcements and handovers.
- Cleaning, temperature and maintenance workflows.
- Evidence attachments, reminders and acknowledgement.

### Priority 4 — Company operations and insights
- Company overview and venue comparisons.
- Shared suppliers and templates.
- Stock variance and wastage analytics.
- Delivery discrepancy workflow.
- Reporting and exports.

### Priority 5 — Commercial launch
- Plans, trials and server-side entitlements.
- Payment provider, webhooks and customer portal.
- Legal/privacy/support readiness.
- Backups and tested restore.
- Pilot feedback, accessibility and performance.
- Public launch only after release gates pass.

### Priority 6 — Advanced automation
- AI assistant and summaries.
- Stock and demand forecasts.
- Suggested orders and rota planning.
- Integrations with accounting, POS and payroll systems, selected by customer demand.

## Success measures

Measure real operational value, not vanity signups:

- Time required to complete a stocktake.
- Percentage of shifts with completed handovers.
- Missed/overdue checklist rate.
- Order discrepancy resolution time.
- Stock variance trend.
- Weekly active venues and active staff.
- Company onboarding completion rate.
- Time to add a new venue.
- Support requests per active venue.
- Trial-to-paid conversion and customer retention.
- Data export and restore test success.

## Guardrails

- Do not launch public self-service registration until organisation/venue isolation and access control pass independent test cases.
- Do not enable instant join codes until code entropy, hashing, scope, expiry, use limits, rate limits and revocation are implemented server-side.
- Do not advertise rota, clocking, AI forecasting, integrations or subscription billing as live until each is shipped and tested.
- Do not send AI prompts data the user is not authorised to see.
- Do not use AI to make employment, disciplinary, safety or financial decisions automatically.
- Do not store payment secrets or service-role credentials in GitHub Pages.
