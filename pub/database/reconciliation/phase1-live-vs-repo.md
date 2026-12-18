# Phase 1 — live/repository migration reconciliation

**Project:** `nrueqeftisjayvfdnqgo`  
**Repository:** `MrJasonDEX/CV-Work`  
**Branch:** `phase1-security-foundations`  
**Status:** partial reconciliation; production apply remains blocked.

## Migration history counts

- Live `supabase_migrations.schema_migrations`: **82** entries.
- Repository `pub/database/migrations` before reconciliation: **36** SQL files.
- **30** files shared the colliding `20261216_` prefix. The remaining files also included eight- and twelve-digit versions.
- **26** local files were mapped to a live fourteen-digit version/name and renamed without changing their SQL blob contents.
- **10** local SQL files could not be matched confidently by migration name. They were moved unchanged to `pub/database/reconciliation/unmapped-source/`, outside the CLI migration directory.
- **56** live history entries still have no one-to-one local source mapping.
- Live history contains two `tavernstack_venue_team_assignments` entries (`20261216140006` and `20261216140107`). The one local source file maps to the first; the second remains unmatched.
- Live history contains `20261216141717_tavernstack_stock_inventory_foundation`; no matching repository source file was found.
- New pending migration: `20261218092300_tavernstack_phase1_security_hardening.sql`. It is not applied to live.

## Applied migrations mapped and renamed

| Previous file | New file |
|---|---|
| `20261216_tavernstack_cellar_keg_tracker.sql` | `20261216200108_tavernstack_cellar_keg_tracker.sql` |
| `20261216_tavernstack_company_venue_management.sql` | `20261216135617_tavernstack_company_venue_management.sql` |
| `20261216_tavernstack_daily_operations.sql` | `20261216203505_tavernstack_daily_operations.sql` |
| `20261216_tavernstack_daily_operations_policy_hardening.sql` | `20261216203616_tavernstack_daily_operations_policy_hardening.sql` |
| `20261216_tavernstack_delivery_evidence_storage.sql` | `20261216174625_tavernstack_delivery_evidence_storage.sql` |
| `20261216_tavernstack_epos_sales_import.sql` | `20261216195039_tavernstack_epos_sales_import.sql` |
| `20261216_tavernstack_invoice_line_match_guard.sql` | `20261216194013_tavernstack_invoice_line_match_guard.sql` |
| `20261216_tavernstack_invoices_waste_intelligence.sql` | `20261216194004_tavernstack_invoices_waste_intelligence.sql` |
| `20261216_tavernstack_keg_change_dates.sql` | `20261216200214_tavernstack_keg_change_dates.sql` |
| `20261216_tavernstack_line_cleaning_schedule_permissions.sql` | `20261216200225_tavernstack_line_cleaning_schedule_permissions.sql` |
| `20261216_tavernstack_recipe_costing.sql` | `20261216183940_tavernstack_recipe_costing.sql` |
| `20261216_tavernstack_recipe_default_settings.sql` | `20261216193611_tavernstack_recipe_default_settings.sql` |
| `20261216_tavernstack_sales_recipe_usage_guard.sql` | `20261216195356_tavernstack_sales_recipe_usage_guard.sql` |
| `20261216_tavernstack_stock_transfers.sql` | `20261216194655_tavernstack_stock_transfers.sql` |
| `20261216_tavernstack_stocktakes.sql` | `20261216162123_tavernstack_stocktakes.sql` |
| `20261216_tavernstack_suppliers_purchase_orders.sql` | `20261216174601_tavernstack_suppliers_purchase_orders.sql` |
| `20261216_tavernstack_tenant_foundation.sql` | `20261216134157_20261216_tavernstack_tenant_foundation.sql` |
| `20261216_tavernstack_venue_access_codes.sql` | `20261216163910_tavernstack_venue_access_codes.sql` |
| `20261216_tavernstack_venue_team_assignments.sql` | `20261216140006_tavernstack_venue_team_assignments.sql` |
| `20261216_tavernstack_waste_photo_scope.sql` | `20261216194402_tavernstack_waste_photo_scope.sql` |
| `202612170001_fix_invite_codes_and_single_venue_rota_access.sql` | `20261217095036_fix_invite_codes_and_single_venue_rota_access.sql` |
| `202612170002_fix_venue_membership_conflict_targets.sql` | `20261217100539_fix_venue_membership_conflict_targets.sql` |
| `20261217_covering_fk_indexes.sql` | `20261217081446_covering_fk_indexes.sql` |
| `20261217_guest_published_menu_views.sql` | `20261217080439_guest_menu_published_views.sql` |
| `20261217_tavernstack_deny_legacy_client_access.sql` | `20261217070102_tavernstack_deny_legacy_client_access.sql` |
| `20261217_tavernstack_supplier_order_table_grants.sql` | `20261217071652_tavernstack_supplier_order_table_grants.sql` |

## Unmapped local source files preserved unchanged

- `20261216_tavernstack_compliance.sql`
- `20261216_tavernstack_member_administration.sql`
- `20261216_tavernstack_notifications.sql`
- `20261216_tavernstack_people_rotas.sql`
- `20261216_tavernstack_people_security_hardening.sql`
- `20261216_tavernstack_platform_admin.sql`
- `20261216_tavernstack_public_qr_menu.sql`
- `20261216_tavernstack_rpc_hardening.sql`
- `20261216_tavernstack_team_invitations.sql`
- `20261216_tavernstack_venue_calendar.sql`

## Live migration history entries still missing a one-to-one source file

| Version | Name |
|---|---|
| `20261215151611` | `tavernstack_core_platform` |
| `20261215151621` | `tavernstack_workspace_security_and_bootstrap` |
| `20261215151727` | `enforce_workspace_data_isolation` |
| `20261215151744` | `tighten_workspace_authorization` |
| `20261215151759` | `seed_workspace_defaults` |
| `20261215151949` | `add_sales_reporting_and_audit` |
| `20261215152029` | `optimize_workspace_policies_and_indexes` |
| `20261215152037` | `refine_membership_policy_actions` |
| `20261215161210` | `tavernstack_rota_portal` |
| `20261215161234` | `rota_shift_member_label` |
| `20261215161921` | `rota_allow_overnight_shifts` |
| `20261215172027` | `tavernstack_operations_hub` |
| `20261215172130` | `tavernstack_operations_hub_hardening` |
| `20261215172139` | `tavernstack_operations_hub_product_fk_fix` |
| `20261215172230` | `tavernstack_private_document_storage` |
| `20261215172331` | `waste_product_tenant_index` |
| `20261215172354` | `daily_sales_access_controls` |
| `20261215172418` | `tavernstack_customer_centre` |
| `20261215172444` | `customer_centre_policy_hardening` |
| `20261215172655` | `tavernstack_ai_usage_limits` |
| `20261215173910` | `remove_ai_insights` |
| `20261215175001` | `tavernstack_ai_tools` |
| `20261215175023` | `tavernstack_ai_tools` |
| `20261215175107` | `tavernstack_ai_indexes` |
| `20261215175749` | `product_alias_memory` |
| `20261215175901` | `product_alias_indexes` |
| `20261215185909` | `tavernstack_byok_ai_connections` |
| `20261215190113` | `tavernstack_ai_usage_controls` |
| `20261215194538` | `tavernstack_external_integrations_foundation` |
| `20261215194624` | `integration_service_role_policies` |
| `20261216094555` | `venue_join_codes` |
| `20261216095159` | `venue_food_hygiene_lookup` |
| `20261216095747` | `platform_access_and_plan_controls` |
| `20261216095805` | `access_request_validation_and_reports_feature` |
| `20261216095818` | `public_access_request_rpc_definer` |
| `20261216100052` | `subscription_status_platform_controlled` |
| `20261216100230` | `subscription_lifecycle_status` |
| `20261216100300` | `map_paused_to_legacy_past_due` |
| `20261216100359` | `serialize_access_request_rate_limit` |
| `20261216100418` | `correct_access_request_email_pattern` |
| `20261216100519` | `restrict_private_access_request_function` |
| `20261216100554` | `validate_access_request_field_lengths` |
| `20261216100613` | `index_access_request_email_rate_limit` |
| `20261216100713` | `prioritize_workspace_read_only_guard` |
| `20261216100739` | `protect_private_company_notes` |
| `20261216100936` | `make_platform_views_invoker_and_private_notes` |
| `20261216101011` | `limit_subscription_view_columns` |
| `20261216101058` | `subscription_summary_rpc_security` |
| `20261216101228` | `revoke_legacy_subscription_update` |
| `20261216101423` | `supplier_price_book_imports` |
| `20261216101517` | `trial_demo_data_tools` |
| `20261216101740` | `allow_supplier_price_import_all_plans` |
| `20261216102916` | `menu_costing_recipes_foundation` |
| `20261216133516` | `wipe_tavernstack_application_database` |
| `20261216140107` | `tavernstack_venue_team_assignments` |
| `20261216141717` | `tavernstack_stock_inventory_foundation` |

The ten unmatched local SQL files may contain SQL corresponding to some live entries, but migration names alone cannot prove that. They were preserved outside the migration directory rather than assigned invented timestamps or treated as pending migrations.

## Live catalog baseline

- 73 public tables were present; all 73 had RLS enabled.
- The live `Company managers can update venues` policy was company-wide for managers and did not call `can_access_venue`.
- `private.save_company_venue` allowed a manager to update an unassigned venue through its SECURITY DEFINER path.
- The live `authenticated` role had no table-level or column-level UPDATE grant on `public.venues` at inspection; the hardening migration explicitly revokes both anyway.
- `tavernstack-delivery-evidence` and `tavernstack-documents` were private buckets, both with **zero objects**.
- The documents bucket had INSERT/UPDATE/DELETE policies using `private.has_role(uuid,text[])`; that helper reads the legacy `public.workspace_members` table, absent from the current schema. There was no documents SELECT policy.
- `suppliers`, `supplier_product_prices` and `supplier_deals` use company-wide manager policies. These are company-wide supplier records, not venue-scoped records, and were left unchanged as requested.
- A scan found no other UPDATE/DELETE/ALL policy on a table with a `venue_id` column that used `has_company_role` without `can_access_venue`, beyond the venues policy being fixed. No additional matching public/private function was returned by the same scan.

## Why this is not yet a complete reconciliation

The 56 unmapped live migration entries mean the repository still cannot reproduce the live migration history exactly. The ten unmatched local SQL files require content-level mapping against live objects, and the second venue-team migration is missing. A complete schema diff must compare columns, constraints, indexes, policies, functions, triggers, storage policies and grants after the missing source is recovered or a canonical baseline is reviewed.

**Do not run `supabase db push` or apply a new migration to production yet.** The Phase 1 hardening migration was tested inside a transaction that was rolled back, but migration-history parity is not complete.
