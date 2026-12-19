# TavernStack implementation review

Reviewed against the repository and live Supabase project on 19 December 2026.

## What is implemented

- Supabase authentication, workspace creation, membership roles and access requests.
- Inventory, stock movements, low-stock/par levels, stocktakes and reconciliation.
- Purchase orders, order lines and partial delivery receiving.
- Handovers, maintenance tasks, checklist templates/runs and compliance check records.
- Rota, availability, leave requests, shift swaps, clock-in/break/clock-out, timesheet corrections and basic labour-cost reporting.
- CSV exports and a deterministic weekly management report.
- Platform customer onboarding, plans, subscriptions and platform audit log.
- Venue-owned OpenAI/Gemini credentials stored through Supabase Vault.
- AI task endpoint for stock deliveries, product catalogues, supplier invoices, rotas, compliance schedules, maintenance incidents, management reports and customer feedback.
- AI assistant now appears inside the venue workspace. Stock, catalogue and rota drafts can be transferred to existing review screens; the user must still correct and approve them.
- Revolut Pro GBP bank-transfer billing with unique payment references, one pending request per venue, manual platform-owner confirmation, subscription activation and printable payment receipts.
- Static source checks now run before GitHub Pages deployment.

## Fixes made during this review

- Stock delivery imports now use one database transaction. A failed line cannot leave a partially imported delivery.
- Rota imports now use one database transaction and reject overlapping shifts as a whole.
- Database triggers now prevent overlapping shifts even when two managers save at the same time.
- Break records cannot be moved or have their start times rewritten by staff; only one open break can exist per time entry.
- Purchase-order lines cannot link inventory items belonging to another venue.
- Self-service venue creation now creates a trial subscription.
- Confirmed Revolut transfers create immutable payment receipts. The customer billing page can view and print them.
- AI prompts treat source text as untrusted data, Gemini uses a separate system instruction, and task results receive basic structure/size validation.
- Retired Stripe billing code remains only as a 410 webhook stub and historical schema/migration material. Current billing screens and billing Edge Function use Revolut bank transfers.
- The dashboard script cache key was updated so browsers fetch the new code.

## Remaining gaps before this is a production-ready pub operating system

### Critical platform work

1. **Subscription entitlement enforcement.** Trial expiry and subscription status are displayed, but a complete server-side entitlement gate has not yet been applied consistently across every operational table and action. Expired venues must retain access to billing and their data while operational writes are restricted.
2. **Migration reconciliation.** The live migration ledger and repository filenames/source set are not fully aligned. Do not run Supabase CLI push or treat the current migration folder as a clean-install bundle until each historical migration is reconciled against the live SQL.
3. **Automated database/security tests.** Static JavaScript/HTML checks now run in CI, but there is no complete automated suite for RLS, role escalation, database triggers, payment lifecycle, or end-to-end browser workflows.
4. **Operational monitoring and recovery.** No complete alerting, backup verification, restore rehearsal, or incident runbook has been established.

### Billing and finance

- Revolut transfers are manually checked. There is no automatic Revolut transaction feed, webhook reconciliation, direct debit or card collection.
- Payment reminders and overdue follow-ups are not automated.
- The generated document is a payment receipt, not a VAT invoice. Formal invoicing needs the platform's legal entity, registered address, VAT status and invoice numbering/tax rules.
- Supplier invoices can be extracted by AI from pasted text, but there is no supplier-invoice register, file archive, purchase-order matching or accounts reconciliation workflow.

### Venue operations

- Compliance checks can be recorded, but there is no evidence/document upload, automated due-date reminder, recurring schedule engine or complete Scottish/UK pub compliance register.
- No dedicated accident/incident register, staff training matrix, licence/personal-licence register, temperature-log workflow or fire-equipment inspection register.
- Checklists are present, but scheduled/overdue execution and escalation notifications are incomplete.
- Maintenance has task tracking, but no contractor register, quote/approval process, asset history or spend tracking.

### People and multi-site

- Rota, leave, swaps and timesheets exist, but there is no complete holiday allowance/balance engine, employee file, contract/training records, payroll export tailored to a named payroll provider, or staff notification delivery.
- Multi-venue workspaces exist, but a true group-level dashboard, central catalogue, cross-site reporting and centralised permissions are incomplete.

### Product and integrations

- AI supports text extraction and review, but not a full document/photo upload and OCR pipeline. Supplier invoice, compliance, maintenance and feedback drafts do not yet have dedicated save/review screens.
- No POS integration, live sales/EPOS feed, accounting integration or automated stock forecasting.
- No installable/offline-first PWA or reliable offline queue/sync.
- The workspace frontend is still concentrated in a large dashboard JavaScript file and a large HTML page. It needs splitting into tested feature modules without changing the current no-build-step deployment model.

## Important operating boundaries

- AI must never silently write operational venue records.
- A Revolut transfer must be verified in Revolut Pro before confirmation.
- Do not claim automatic payments, VAT invoicing, payroll compliance, or full regulatory compliance until those workflows are implemented and tested.
- Do not delete legacy Stripe schema/history or unrelated shared Supabase objects as part of the Revolut migration.
