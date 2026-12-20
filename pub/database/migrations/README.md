# TavernStack database migrations

The live TavernStack database is Supabase project `jtuujmfivkmwezwsckxm` in `eu-west-1`.

## Important: migration history needs reconciliation

Do **not** run `supabase db push` against the live project or use these files as a clean-install bundle yet.

The live Supabase migration ledger and the repository's numbered SQL files are not fully aligned:
- several migrations have the same name but different timestamp versions;
- some repository SQL files do not have a matching migration-ledger entry by name;
- the live ledger also contains older portfolio/PSN migrations that are not part of TavernStack's current source folder;
- some live objects were created through direct migration application and their original source/version needs to be reconciled.

This drift does not mean the live database is missing those features. It means the repository is not yet a reliable one-command rebuild of the live schema. New migrations should be applied to the explicitly confirmed project, then committed with the exact version returned by Supabase. Do not alter migration history merely to make the lists look aligned. Reconcile each historical migration against its actual SQL before using CLI push or fresh-project restore.

## Current additions

Recent live migrations add:
- Revolut Pro bank-transfer payment requests and manual confirmation, with immutable payment receipts;
- trial subscriptions for self-service venue creation;
- atomic stock-catalogue, purchase-order, delivery and rota imports;
- receipt-ledger enforcement: submitted order lines cannot be rewritten, receipts can only be recorded through the receiving workflow, and received quantities must match receipt history;
- stock-on-hand enforcement: new items start at zero, opening stock is a movement, and direct quantity edits are blocked;
- atomic stocktake counts and reconciliation, with the original snapshot protected;
- atomic clock-in, break and clock-out actions, plus audited manager timesheet corrections;
- leave submission and review, with approved leave checked by rota scheduling;
- shift-swap claims and manager approval with active-member and overlap checks;
- checklist template integrity, atomic item updates and completion;
- confidential incident reporting, manager status review and weekly-report inclusion;
- maintenance and handover lifecycle protections;
- append-only compliance checks;
- consolidated profile and billing read policies;
- workspace onboarding now creates the owner membership and default labour settings exactly once, with the Starter trial subscription created atomically;
- access-request approval/rejection now runs as one transaction, with review rights limited to venue owners and admins.
- workspace membership identity is immutable, and a venue cannot lose or demote its final active owner.
- membership inserts enforce the role hierarchy at database level, so only an existing owner can appoint an owner or administrator.

## Rollback discipline

New operational changes are applied as forward migrations. If a change needs reversing, use a reviewed corrective migration that restores the prior function, trigger or policy behaviour. Do not improvise a rollback by dropping triggers or disabling RLS. The full rollback script below is only for a deliberately approved, backed-up teardown of the entire TavernStack schema.

## Rollback

`rollback_all_tavernstack.sql` is a destructive full rollback, not a per-migration down script. It can permanently delete venue, stock, stocktake, order, checklist, handover, maintenance, staff and billing data. Never run it on the live project as a troubleshooting step. Export and verify backups before any rollback.

The migration set does not drop shared extensions such as `pgcrypto`, because other applications in the same Supabase project may use them.
