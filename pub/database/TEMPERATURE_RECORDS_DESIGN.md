# Cellar and temperature records — implementation design

Status: **design only; no production database changes**.

The existing Cellar & Equipment page is a shift checklist. It is not a temperature log and must not be presented as proof that statutory or venue-specific readings have been taken. This design separates actual measured readings from task completion.

## Requirements

- Record a real measured value against a named piece of equipment or monitored area.
- Record unit, date/time, staff member and the shift in progress where available.
- Support configurable limits per equipment item; never hard-code a universal legal temperature.
- Flag out-of-range readings and require a corrective action before the record can be closed.
- Preserve the original reading and append follow-up readings rather than overwriting history.
- Make records exportable for a manager review while keeping access workspace-scoped.

## Proposed tables

### `ops_temperature_assets`

- `id uuid primary key`, `workspace_id uuid not null references workspaces(id)`
- `name text not null`, `area text not null` (cellar, bar, kitchen, freezer, other)
- `measurement_type text not null` (temperature)
- `unit text not null default '°C'`
- `min_value numeric`, `max_value numeric`, with `min_value is null or max_value is null or min_value <= max_value`
- `active boolean not null default true`
- `sort_order integer not null default 0`
- `created_at timestamptz not null default now()`
- Limit changes should be audited with the prior and new values and an effective timestamp.

### `ops_temperature_readings`

- `id uuid primary key`, `workspace_id uuid not null references workspaces(id)`
- `asset_id uuid not null references ops_temperature_assets(id)`
- `shift_id uuid references ops_shifts(id)`
- `reading numeric not null`, `unit text not null`
- `recorded_by uuid not null references auth.users(id)`
- `recorded_at timestamptz not null default now()`
- `out_of_range boolean not null` (calculated server-side from the asset limits active at record time)
- `corrective_action text`, `reviewed_by uuid references auth.users(id)`, `reviewed_at timestamptz`
- `created_at timestamptz not null default now()`
- A database trigger or controlled RPC must calculate the out-of-range flag. Never trust a browser-provided boolean.
- If a reading is out of range, require corrective action and create an outstanding follow-up until reviewed.
- Do not allow ordinary users to update or delete a submitted reading. Corrections should be appended as a linked amendment with actor, reason and timestamp.

## Access and audit

- Enable RLS on both tables and require workspace membership on every read/write.
- Staff may read active asset definitions and insert readings for their workspace.
- Managers may create/update/retire assets, review readings and append corrections.
- Staff must not change limits, recorded values, timestamps, authors or review state after submission.
- Log asset/limit changes, review decisions and corrections in the workspace audit trail.
- Avoid putting sensitive personal data in notes.

## UI sequence

1. Equipment setup: manager adds cellar, bar-fridge, freezer and other monitored assets with approved venue limits.
2. Readings: staff select an asset, enter a measured value and submit.
3. Exceptions: out-of-range readings are highlighted and require a corrective-action note.
4. Follow-up: manager records review and any follow-up measurement.
5. History: filter by date, asset, area and exception status; export a read-only report.

## Required tests

- A user cannot read another workspace's assets or readings.
- Staff cannot change equipment limits or alter submitted historical readings.
- Out-of-range calculation uses the server-side configured limits.
- A reading with an out-of-range result cannot be submitted without corrective action.
- Every correction preserves the original reading and captures the actor and reason.
- Europe/London daylight-saving changes do not shift the displayed recorded time.
- The UI clearly distinguishes checklist completion from actual temperature readings.

## Release gate

Do not create these tables or policies directly in production. Review and test the migration on an isolated development database, confirm the venue's actual monitoring equipment and limits with management, run Supabase security/performance checks, and obtain explicit approval before production application.
