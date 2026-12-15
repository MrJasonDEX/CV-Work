# BAR STOCK AI — Organisation, venues and staff access architecture

**Status:** Proposed architecture for implementation. This document does not alter the production database.

## Product model

BAR STOCK AI is a multi-tenant hospitality platform. A customer account represents a **company / organisation**. An organisation may own one or many **venues** (pubs, bars, restaurants or other hospitality locations). Each venue has its own operational workspace and venue-level managers and staff.

The current Chapmans workspace is the first pilot venue. It must be migrated into this model without losing stock, suppliers, orders, shifts, handovers, maintenance, events, task checks or audit history.

### Hierarchy

```text
BAR STOCK AI
└── Organisation / Company
    ├── Organisation owner
    ├── Organisation administrators
    ├── Venue A
    │   ├── Venue managers
    │   └── Venue staff
    ├── Venue B
    │   ├── Venue managers
    │   └── Venue staff
    └── Organisation-wide staff (optional future role)
```

A sole-trader pub can create one organisation with one venue. A multi-site operator can add venues under the same organisation and manage them from a company-level view.

## Roles and scope

### Organisation roles

- **Owner:** Owns the organisation, controls subscription/billing, organisation settings, ownership transfer and all venues.
- **Organisation admin:** Manages organisation profile, venues, invitations and memberships as explicitly delegated. Cannot transfer ownership or control billing unless separately authorised.
- **Finance/billing contact (future optional permission):** Can view invoices and manage billing without gaining access to operational venue records.

### Venue roles

- **Venue manager:** Manages staff access for their venue if the owner/admin has delegated this permission; manages venue operations and reports.
- **Supervisor (optional future role):** Limited delegated operational permissions.
- **Staff:** Performs permitted shift, stock and operational tasks in assigned venue(s).

One person can belong to more than one organisation and more than one venue. A user may be a manager in one venue and staff in another. Role assignment is always scoped; there is no global "manager" flag that grants access to every customer.

## Joining and invitations

Provide three distinct flows, backed by one secure membership service.

### 1. Personal invitation

An owner/admin or delegated venue manager enters an email address, chooses the organisation, venue(s) and role, then sends an invitation.

- Invitation is bound to the intended email address, organisation, venue scope and role.
- The recipient must authenticate and verify the invited email before accepting.
- Existing users can accept an invitation without creating another account.
- Invitations expire, can be revoked and are single-use.
- A manager can only invite roles and venues within their delegated scope.
- Owner/admin role invitations are restricted to the owner or an explicitly authorised organisation administrator.
- Invitation acceptance is atomic and idempotent: double-clicks or retries cannot create duplicate memberships.

### 2. Organisation join code

An owner/admin creates a code for the organisation. A user signs in, enters the code and requests to join.

- The owner chooses the organisation's join policy: **approval required** (recommended default) or **instant staff access** for trusted, restricted codes.
- Under approval required, the code creates a pending request. An authorised owner/admin reviews the applicant and selects the permitted venue and role.
- Under instant staff access, a valid code can create only the preconfigured staff membership for its exact organisation/venue scope. It cannot grant manager, admin, owner or billing rights.
- Instant codes should be restricted to a single venue by default, with a short expiry, a use limit, optional email-domain restriction, rate limiting and immediate revocation controls.
- A manager-created code can only grant staff access to the manager's own venue and only if the owner has enabled that delegation.
- Codes must never expose organisation data before successful validation and membership creation.

### 3. Venue join code

A delegated venue manager creates a code restricted to their own venue.

- The applicant can either request access or join instantly as staff, depending on the owner-controlled policy for that code.
- Pending requests go to the venue manager or organisation approver according to the company's configured approval policy.
- Instant access can only create the preconfigured staff membership in that one venue.
- The code cannot grant manager/admin privileges or access another venue.
- Managers cannot create codes for venues outside their own scope.

### Invitation and join-code security

Never store raw reusable codes in readable database fields. Generate high-entropy random tokens, store only a cryptographic hash, compare securely server-side, rate-limit attempts and record failed attempts. Show the raw code only when created; do not provide a way to retrieve it later.

Use distinct token types and database records for personal invitations and join codes. Personal invitations should be random, single-use tokens. Join codes should be revocable and scoped. All code creation, rotation, revocation, request approval/rejection and membership changes must be audited.

Do not place secrets in the static GitHub Pages client. Code validation and membership changes must run in a trusted server-side function or narrowly scoped database RPC with explicit authorisation checks.

## Proposed data model

Names below are conceptual; final SQL types and constraints must be reviewed against the existing schema.

- `organisations`: organisation identity, legal/display name, owner, status and timestamps.
- `organisation_members`: organisation, user, organisation role, status, invited/accepted timestamps.
- `workspaces` (existing table): becomes / remains a venue-level workspace and receives a non-null `organisation_id`.
- `workspace_members` (existing table): venue membership and venue-scoped role; unique on workspace/user.
- `membership_invitations`: token hash, intended email, organisation, optional venue, role, invited by, expiry, accepted/revoked timestamps.
- `join_codes`: token hash, organisation, optional venue, permitted default role, max uses, usage count, expiry, created by, revoked timestamp.
- `join_requests`: applicant user, code reference, organisation, requested venue, requested role (never privileged by applicant), status, reviewed by, review note and timestamps.
- `organisation_audit_log`: organisation-level administration and membership events, in addition to existing venue audit records.

Use foreign keys and unique constraints to prevent duplicate membership and cross-organisation venue assignment. The organisation/venue relationship must be enforced by the database, not assumed from browser state.

## Workspace experience

After login, users with one venue go directly to that venue. Users with multiple venue memberships see a venue switcher and only see venues they are authorised to access. Organisation owners/admins get a company overview with venue cards, membership/invitation management and subscription information. Venue staff see only their assigned operational workspace.

The current app's dynamic workspace name is a start, but the app must also load the current user's authorised venue list and scope every query/action to the selected venue.

## Approval policy

The organisation owner controls the default access policy:

- Invite-only: no join-code requests; personal invitations required.
- Code + approval: valid code creates a pending request; an owner/admin approves.
- Controlled instant staff join: an owner enables specific codes to add staff directly to a defined venue, with expiry, use limits and revocation.
- Venue approval: venue manager may approve staff only for their own venue, within a role ceiling set by the owner.

No setting should permit a code to grant owner, billing or organisation-admin rights.

## Required test cases

1. A user with no membership cannot read any organisation or venue data.
2. A code configured for approval creates a pending request and grants no data access.
3. A code configured for instant staff access creates only the exact pre-authorised staff membership.
4. An expired, revoked, exhausted or malformed code is rejected.
5. A code for organisation A cannot join or request membership in organisation B.
6. A venue code cannot grant membership to a sibling venue.
7. A venue manager cannot create an owner/admin invitation or grant a role above their ceiling.
8. An invitation to a different email cannot be accepted by the wrong user.
9. An invitation can be accepted once only; concurrent/retried acceptance is idempotent.
10. Existing users can join a second company without a duplicate Auth account.
11. A user who is manager at venue A and staff at venue B receives different permissions at each venue.
12. Removing membership revokes access to that venue and organisation data.
13. Company-level reporting aggregates only venues in that organisation.
14. Direct REST calls using substituted organisation, venue, membership or record IDs are denied.
15. Company owner can see all company venues but cannot read another company's records.
16. Subscription entitlements are checked server-side for organisation and venue limits.

## Implementation phases

1. Approve the hierarchy, role scope and join approval rules.
2. Build a migration plan from the current one-workspace Chapmans setup to one organisation + one venue.
3. Add organisation tables, membership relations and tenant-safe constraints in a reviewed migration.
4. Add RLS and server-side invitation/code operations, plus adversarial tests.
5. Build organisation setup, venue creation, invite management, join-code management and approval queue.
6. Build the multi-venue switcher and company overview.
7. Add organisation subscription entitlements and billing after isolation tests pass.

**Release blocker:** Do not enable public company registration or join codes against production until the migration, tenant isolation, role enforcement, invitation validation, rate limits, audit trail, export and backup/restore are tested. No production changes are authorised by this design document.
