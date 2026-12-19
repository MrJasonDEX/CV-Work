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
- Revolut Pro bank-transfer payment requests and manual confirmation;
- an immutable payment receipt for each confirmed transfer;
- trial subscriptions for self-service venue creation;
- atomic stock-delivery and rota imports;
- rota overlap, break-time and cross-venue order-line integrity checks.

## Rollback

`rollback_all_tavernstack.sql` is a destructive full rollback, not a per-migration down script. It can permanently delete venue, stock, stocktake, order, checklist, handover, maintenance, staff and billing data. Never run it on the live project as a troubleshooting step. Export and verify backups before any rollback.

The migration set does not drop shared extensions such as `pgcrypto`, because other applications in the same Supabase project may use them.
