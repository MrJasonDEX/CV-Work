# Phase 1 live migration reconciliation

Last checked: 18 December 2026

## Applied to production

| Migration file | Version | Name | Live status |
|---|---:|---|---|
| `20261218124500_save_company_venue_manager_scope.sql` | `20261218124500` | `save_company_venue_manager_scope` | Applied |

Production project: `nrueqeftisjayvfdnqgo`.

Verification evidence:
- The production `supabase_migrations.schema_migrations` row is version `20261218124500`, name `save_company_venue_manager_scope`.
- The obsolete version `20261218103653` is absent.
- The live `private.save_company_venue` definition contains the manager venue-assignment check using `private.can_access_venue`.
- Six transaction-scoped authenticated-role/JWT-claim cases returned the expected outcomes.
- The test transaction was rolled back; test company, venue and auth-user counts were all zero.

This reconciliation entry records only the migration above. Other Phase 1 items are not represented as applied by this document.
