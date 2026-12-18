# Phase 1 live migration reconciliation

Last checked: 18 December 2026

## Applied to production

| Migration file | Version | Name | Live status |
|---|---:|---|---|
| `20261218124500_save_company_venue_manager_scope.sql` | `20261218124500` | `save_company_venue_manager_scope` | Applied |

## Not applied to production

| Migration file | Version | Name | Live status |
|---|---:|---|---|
| `20261218133000_venue_policy_and_legacy_storage_hardening.sql` | `20261218133000` | `venue_policy_and_legacy_storage_hardening` | **NOT applied — awaiting explicit approval** |

Production project: `nrueqeftisjayvfdnqgo`.

## Verification evidence

### Passed

- The production `supabase_migrations.schema_migrations` row is version `20261218124500`, name `save_company_venue_manager_scope`.
- The obsolete version `20261218103653` is absent.
- The live `private.save_company_venue` definition contains the manager venue-assignment check using `private.can_access_venue`.
- Six transaction-scoped authenticated-role/JWT-claim cases for the venue-scope function returned the expected outcomes.
- The venue test transaction was rolled back; test company, venue and auth-user counts were all zero.

### Pending local verification

- The new `pub/database/tests/storage_documents_local.sql` applies the candidate storage migration inside its own transaction, runs the role/JWT storage policy matrix, then rolls everything back.
- This environment has no local PostgreSQL client or local Supabase database service, so the storage test has **not yet been executed**. No storage case is recorded as passed.
- The test prints a raw `PASS`/`FAIL` NOTICE for every case, including row counts or PostgreSQL error text, followed by post-rollback object/company/venue/user counts.

This reconciliation entry records only the migration above as applied. The storage-hardening migration remains prepared and is not applied to production.
