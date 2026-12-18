# TavernStack database migrations

These files are the source-controlled record of the migrations already applied to Supabase project `jtuujmfivkmwezwsckxm` on 18 December 2026.

Apply the numbered timestamped migrations in ascending order to a fresh project. The set includes the initial SaaS foundation plus stock movement reconciliation, workspace profile visibility and stocktake reconciliation. Keep the numbered files in order so triggers and policies are installed after their dependent tables.

## Rollback

`rollback_all_tavernstack.sql` removes the TavernStack database objects created by this migration set. It is intentionally a full rollback, not a per-migration down script. It permanently deletes venue, stock, stocktake, order, checklist, handover, maintenance and membership data. Export data before using it on a live installation.

The migration set does not drop the `pgcrypto` extension because other applications in the same Supabase project may use it.
