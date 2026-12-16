-- Phase 7: track partial receipts, delivery issues and credit-note follow-up.
alter table public.purchase_order_items
 add column if not exists delivery_issue text check(delivery_issue is null or delivery_issue in ('short','wrong','damaged','quality','other')),
 add column if not exists delivery_issue_notes text,
 add column if not exists credit_note_required boolean not null default false,
 add column if not exists issue_photo_path text;
alter table public.purchase_orders add column if not exists delivery_notes text;
create index if not exists purchase_order_items_credit_note_idx on public.purchase_order_items(workspace_id,credit_note_required) where credit_note_required=true;
