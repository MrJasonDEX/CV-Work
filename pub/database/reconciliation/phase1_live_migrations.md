# Phase 1 live migration reconciliation

Last checked: 18 December 2026

## Applied to production

| Migration file | Version | Name | Live status |
|---|---:|---|---|
| `20261218124500_save_company_venue_manager_scope.sql` | `20261218124500` | `save_company_venue_manager_scope` | Applied |
| `20261218111857_venue_policy_and_legacy_storage_hardening.sql` | `20261218111857` | `venue_policy_and_legacy_storage_hardening` | Applied |

Production project: `nrueqeftisjayvfdnqgo`.

## Verification evidence

### Passed locally

- Storage policy test matrix: **17 PASS**.
- The storage cases were tested locally; they have **not yet been tested on live**.

### Live verification

- Live migration history reports version `20261218111857`, name `venue_policy_and_legacy_storage_hardening`.
- The earlier venue-scope migration history reports version `20261218124500`, name `save_company_venue_manager_scope`.
- The live venue-scope function verification previously confirmed the manager venue-assignment check using `private.can_access_venue`.
- Six transaction-scoped authenticated-role/JWT-claim cases for the venue-scope function returned the expected outcomes.
- The venue test transaction was rolled back; test company, venue and auth-user counts were all zero.

The storage migration is recorded as applied based on the live migration history supplied for reconciliation. Its storage permission cases remain locally tested only; no claim is made that those cases have been run against live.
