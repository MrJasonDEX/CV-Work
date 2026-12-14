# Staff rota and availability — implementation design

Status: **design only; not applied to Supabase**.

This document is the contract for the next BAR STOCK AI department. The current application is deployed at `/pub/`; the live database has not been altered for rota work.

## Goals

- Managers create, edit, publish and cancel planned shifts.
- Staff can see only their own published shifts, plus their own availability and time-off requests.
- Managers can see the workspace rota, staff availability and pending time-off requests.
- A rota can be drafted without staff seeing it until it is published.
- Every manager action is attributable and auditable.
- Store timestamps as `timestamptz`; display them in the venue's Europe/London timezone.
- Prevent overlapping shifts for the same staff member and prevent approved time off from being silently ignored.

## Proposed tables

### `staff_availability`

- `id uuid primary key`
- `workspace_id uuid not null references workspaces(id)`
- `user_id uuid not null references auth.users(id)`
- `weekday smallint not null check (weekday between 0 and 6)` (Postgres convention: Sunday = 0)
- `available_from time`, `available_to time`
- `unavailable boolean not null default false`
- `effective_from date`, `effective_until date`
- `notes text` (short, optional; no medical or sensitive personal details)
- `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
- Check: available ranges must be complete and `available_to > available_from`; unavailable rows do not require times.
- Unique key to prevent duplicate weekday/effective-period entries for the same member.

### `staff_time_off_requests`

- `id uuid primary key`
- `workspace_id uuid not null references workspaces(id)`
- `user_id uuid not null references auth.users(id)`
- `starts_on date not null`, `ends_on date not null` with `ends_on >= starts_on`
- `note text` optional; staff should not enter medical details.
- `status text not null default 'pending'` constrained to `pending`, `approved`, `declined`, `withdrawn`
- `reviewed_by uuid references auth.users(id)`, `reviewed_at timestamptz`, `review_note text`
- `created_at timestamptz not null default now()`
- Staff can create and withdraw their own pending requests. Managers review requests.

### `staff_rota_shifts`

- `id uuid primary key`
- `workspace_id uuid not null references workspaces(id)`
- `user_id uuid not null references auth.users(id)`
- `shift_date date not null`
- `starts_at timestamptz not null`, `ends_at timestamptz not null`, with `ends_at > starts_at`
- `break_minutes integer not null default 0 check (break_minutes between 0 and 600)`
- `position text not null` (e.g. bar, floor, kitchen, supervisor)
- `notes text` optional operational notes only
- `status text not null default 'draft'` constrained to `draft`, `published`, `cancelled`
- `created_by uuid not null references auth.users(id)`, `updated_by uuid references auth.users(id)`
- `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
- A database-side overlap guard must serialize concurrent writes per workspace/member and reject overlapping non-cancelled shifts. Do not rely on a browser-only clash check.
- Publishing must check approved time off and recorded unavailability. A manager may override only with a required reason, recorded in the audit log.

## Access control

Enable RLS on all three tables.

- Every policy must first prove workspace membership through `workspace_members` and `auth.uid()`.
- Staff: read their own availability and time-off requests; insert/update only their own availability and pending time-off requests; read only their own **published** rota shifts.
- Managers (roles `owner`, `admin`, `manager`): read all rota/availability/time-off records in their workspace; create/update/publish/cancel shifts; review time-off requests.
- Staff must never update rota shift assignments or publication status.
- No policy should trust user-editable `user_metadata` claims.
- Policies must include both `USING` and `WITH CHECK` for updates.
- Keep notes free of sensitive personal information. Do not store sickness diagnoses or other medical details.

## UI sequence

1. **Rota**: week view, previous/next week, staff lanes, draft/published state, shift editor, clash warning.
2. **My availability**: recurring weekly availability with effective dates.
3. **Time off**: request dates, see decision state, withdraw pending requests.
4. **Manager review**: pending requests and conflict list before publishing.
5. **Audit**: log create/edit/delete/publish/cancel/review and any manager override.

## Required tests before release

- Staff A cannot read Staff B's draft or published shift.
- Staff cannot create or change another user's availability/time-off request.
- Staff cannot create, edit, publish or cancel rota shifts.
- A manager cannot access another workspace's records.
- Two concurrent overlapping shift inserts for one member cannot both succeed.
- A published shift cannot overlap approved time off unless a manager explicitly overrides it with a recorded reason.
- Daylight-saving transitions in Europe/London preserve the intended local start/end times.
- Rota changes and time-off decisions appear in audit history.

## Release gate

No tables, policies, triggers or functions have been applied. Before implementation, review the SQL against the live schema, test it on an isolated Supabase development branch, run Supabase security/performance checks, and obtain explicit approval before applying any production migration. Once approved and tested, build the UI against the verified schema and release it through the existing GitHub Pages workflow.
