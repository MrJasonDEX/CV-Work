# BAR STOCK AI — Commercial product roadmap

**Status:** Product development in progress. This roadmap is a planning document, not a statement that every item is available today.

## Product direction

BAR STOCK AI is intended to become a subscription software service for independent pubs, bars and hospitality operators. Chapmans is the initial real-world workspace and proving ground; it must not become a hard-coded tenant or the limit of the product.

The public homepage lives at `pub/index.html`. The private staff workspace lives at `pub/app.html`. The old `/software/` URL redirects to the main product homepage. The repository root portfolio and the legacy `stock.html` must remain separate and protected.

## Product principles

- Solve repeat operational problems before adding novelty.
- Mobile-first, fast, accessible, low-friction workflows.
- Each paying business owns a private workspace and its data.
- Tenant boundaries are enforced by database policy, never only by front-end filters.
- No financial dashboard metrics unless the product has a clear, trustworthy data model and customers ask for them.
- Do not advertise planned features as available.
- Automate routine onboarding and billing, while keeping support and recovery paths clear.
- Avoid vendor lock-in where practical; make customer data exportable.

## Intended customer journey

1. Discover the product through search, referrals, content or partner recommendations.
2. Understand the product, current capabilities and limitations on the marketing site.
3. View a guided demo or request an early-access trial.
4. Create an organisation and venue.
5. Invite staff with role-based access.
6. Configure product catalogue, suppliers, order cycles, checklists and venue settings.
7. Start a trial or choose a subscription once billing is implemented.
8. Manage subscription, invoices, users and data export without contacting the founder for routine tasks.

## Build phases

### Phase 1 — Reliable core product

- Stabilise authentication, password recovery and account approval.
- Verify stocktake, catalogue, supplier, ordering, order history and receiving workflows end to end.
- Improve the shift-led dashboard and responsive navigation.
- Add clear empty states, validation, error handling and audit history.
- Add automated browser-level smoke tests for key workflows.
- Keep the existing Chapmans workspace intact.

### Phase 2 — Multi-tenant foundation

- Introduce an organisation/tenant model with one or more venues per organisation.
- Model membership, roles and venue-level permissions.
- Migrate existing Chapmans data into a Chapmans tenant without losing records.
- Enforce tenant isolation with RLS on every exposed table, including storage objects and future tables.
- Test cross-tenant access denial, role escalation, invitation abuse and account removal.
- Add tenant-aware audit events and secure exports.
- Never trust user-editable metadata for authorisation.

**Release gate:** no external customer onboarding until isolation tests pass and a security review is complete.

### Phase 3 — Onboarding and configuration

- Self-service organisation and venue setup.
- Venue profile, timezone, opening days and operational preferences.
- Import catalogue and supplier data from CSV with preview, validation and rollback.
- Reusable stock categories, order templates and checklist templates.
- Invite staff by email with expiring, single-use invitations.
- Guided first-shift checklist and sample data option.
- Help centre and contextual guidance.

### Phase 4 — Commercial subscriptions

- Select a payment provider after comparing UK availability, recurring billing, fees, tax/VAT handling, customer portal and webhook reliability.
- Keep secret payment credentials server-side only.
- Implement signed, idempotent billing webhooks.
- Store subscription state and entitlements server-side; never rely on a browser redirect as proof of payment.
- Trial lifecycle, plan changes, failed payment retries, cancellation, invoices and customer self-service.
- Graceful read-only/export behaviour for expired or cancelled accounts.
- Reconcile provider events and maintain an auditable billing history.

**Release gate:** test payment success, duplicate webhooks, failed payments, refunds, cancellation and subscription changes in provider sandbox before enabling live charges.

### Phase 5 — Support and retention

- In-app help and support request workflow.
- Status/incident communication.
- Data export, retention and account deletion procedures.
- Automated backups and tested restore procedure.
- Privacy notice, terms, acceptable-use policy and data-processing terms.
- UK GDPR assessment, processor/subprocessor register and breach-response process.
- Accessibility and browser/device testing.

### Phase 6 — Growth

- Search-friendly educational content for pub operations.
- Public product demo with clearly labelled demo data.
- Customer stories only with permission and verifiable outcomes.
- Referral and partner programme only after support capacity is understood.
- Usage analytics with privacy-conscious defaults.
- Additional venues, groups and advanced roles after the core product is stable.

## Feature areas

- Home and shift overview
- Stock catalogue and stocktake
- Supplier directory and purchasing
- Order cycles and order history
- Delivery receiving and discrepancies
- Shift handover
- Opening, daytime and closing routines
- Cellar and equipment checks
- Cleaning and hygiene
- Safety and compliance records
- Maintenance and faults
- Events and functions
- Staff directory, availability, rota and attendance
- Training, documents and acknowledgements
- Reporting and audit

Feature availability must be labelled accurately in the product and marketing site. Staff rota, time tracking, training records, full compliance registers, subscription billing and self-service onboarding are not to be represented as live until implemented and tested.

## Architecture and security guardrails

- Keep the browser publishable key only in the public client; never expose service-role or payment secrets.
- Every tenant-owned row must carry a tenant identifier and be protected by restrictive RLS.
- Validate role and tenant membership on the server/database side.
- Use database constraints for invariants such as overlapping shifts and idempotent stock movements.
- Use secure server-side functions for privileged actions and payment webhooks.
- Do not put secrets in GitHub Pages or static JavaScript.
- Use private storage buckets and tenant-scoped object policies for documents.
- Test RLS using separate users belonging to different tenants.
- Apply production schema changes only after migration review, backup and explicit approval.
- Keep audit trails for sensitive operational and administrative changes.

## Commercial assumptions to validate

Potential plans could be based on venue count, team size and feature tier. No price is committed yet. Validate willingness to pay with independent operators before publishing pricing. The initial goal is a small number of genuine pilot venues, evidence of repeat usage and low support burden—not inflated signup numbers.

## Current release status

- Public product homepage: published under `/pub/`; legacy `/software/` redirects to it.
- Initial pilot operations application: available under `/pub/app.html`; workspace shell is being made venue-neutral. Existing Chapmans data remains the pilot dataset.
- Product roadmap: this document.
- Multi-tenant onboarding: planned, not yet available.
- Subscription billing: planned, not yet available.
- Automated self-service sales: planned, not yet available.
- Production database schema/RLS changes for SaaS tenancy: not applied.


## 15 December 2026 — implementation and readiness update

- The public product homepage is now `pub/index.html`; the staff workspace is `pub/app.html`.
- The legacy `software/` page redirects to the public product homepage.
- Homepage and staff workspace use the current `pub/assets/css/main.css` brand palette.
- GitHub Actions validation and Pages deployment succeeded for the new structure.
- A read-only Supabase commercial-readiness audit is recorded in `pub/database/COMMERCIAL_READINESS_AUDIT.md`.
- The audit identified role enforcement, the incomplete self-registration request flow, single-workspace assumptions in the admin Edge Function, least-privilege grants and leaked-password protection as work to complete before external customer onboarding.
- No production database schema, RLS policy, Auth setting or Edge Function was changed during the audit.


- Proposed owner/admin/manager/staff permissions are documented in `pub/database/ROLE_PERMISSION_MATRIX.md`; database enforcement and direct-API negative tests remain outstanding.
- The existing workspace shell now loads its venue name from the workspace record rather than hard-coding Chapmans, preparing the interface for additional venues.


## Organisation and staff joining model

- Product hierarchy: one BAR STOCK AI organisation/company can contain one or many venue workspaces.
- A user can belong to multiple organisations and venues with a different scoped role at each venue.
- Staff can request access using an organisation join code or a venue-specific join code; codes create pending requests, not automatic access.
- Owners and authorised administrators can send personal email invitations with a defined venue and role.
- Venue managers can issue venue-scoped staff codes and invitations only if the organisation owner delegates that permission.
- Join codes and invitations must be hashed, scoped, expiring, revocable, rate-limited, single-use where appropriate, and audited. No code can grant owner or organisation-admin privileges.
- Detailed data model, approval rules and security tests: `pub/database/ORGANISATION_AND_JOIN_ACCESS_DESIGN.md`.
- This is a design stage only. No production database changes or public join-code registration have been enabled.


## Expanded product strategy

The broader product vision and prioritised delivery plan are now documented in `software/PRODUCT_VISION.md`. The proposed product areas include company/venue management, staff access, stock and purchasing, venue operations, owner reporting, AI-assisted workflows and self-service commercial operations.

Delivery priorities:
1. Make current operations, permissions and data reliable.
2. Implement the multi-company / multi-venue foundation.
3. Deliver secure invitations, join codes and self-service onboarding.
4. Build staff My Shift and manager Venue Command experiences.
5. Add group reporting, automation and company-wide operations.
6. Launch subscriptions only after security, backup, legal and support release gates pass.

Advanced AI, payroll/POS integrations, predictive ordering and other future capabilities are strategic proposals, not current live features.
