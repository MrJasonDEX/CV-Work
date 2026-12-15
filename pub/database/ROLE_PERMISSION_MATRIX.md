# BAR STOCK AI — Role and permission matrix

**Status:** Proposed authorisation model for review and implementation. This document does not change production permissions.

## Roles

- **Owner:** Legal/account owner for an organisation. Controls ownership, billing, organisation settings and venue access.
- **Admin:** Trusted administrator for assigned venue(s). Manages staff and venue configuration but cannot transfer ownership or control billing.
- **Manager:** Runs day-to-day venue operations and supervises staff.
- **Staff:** Performs assigned shift, stock and operational work. Cannot administer the venue.

Permissions must be enforced by PostgreSQL RLS or narrowly scoped server-side functions. Hiding a button in JavaScript is not security.

## Proposed permission matrix

| Area / action | Owner | Admin | Manager | Staff |
|---|---:|---:|---:|---:|
| View assigned venue workspace | Yes | Yes | Yes | Yes |
| Edit organisation identity and ownership | Yes | No | No | No |
| Edit venue profile and operating settings | Yes | Yes | Limited | No |
| Invite/remove staff | Yes | Yes | No* | No |
| Assign owner/admin roles | Yes | No | No | No |
| Assign manager/staff roles | Yes | Yes | No* | No |
| View staff directory | Yes | Yes | Yes | Limited |
| Manage product catalogue | Yes | Yes | Yes | Read |
| Record stock counts | Yes | Yes | Yes | Yes |
| Record stock movements/wastage | Yes | Yes | Yes | Yes |
| Create/edit/approve supplier orders | Yes | Yes | Yes | Read |
| Manage supplier records | Yes | Yes | Yes | Read |
| Open/close shifts | Yes | Yes | Yes | Participate |
| Edit checklist templates | Yes | Yes | Yes | No |
| Complete assigned checklist items | Yes | Yes | Yes | Yes |
| Create handover notes | Yes | Yes | Yes | Yes |
| Resolve/reassign handover notes | Yes | Yes | Yes | No |
| Report maintenance issues | Yes | Yes | Yes | Yes |
| Assign/complete maintenance work | Yes | Yes | Yes | No |
| Manage events and functions | Yes | Yes | Yes | Read |
| Manage compliance/cleaning templates | Yes | Yes | Yes | No |
| Complete compliance/cleaning checks | Yes | Yes | Yes | Yes |
| View audit history | Yes | Yes | Limited | No |
| Export venue data | Yes | Yes | No | No |
| Manage subscriptions and billing | Yes | No | No | No |

* These permissions can be enabled later by an explicit owner-controlled delegation setting; they are disabled by default.

## Data access rules

1. Every tenant-owned row must carry a validated tenant or venue identifier.
2. Membership in one venue never grants access to another venue.
3. A user-supplied `workspace_id` is a selector, not proof of permission.
4. Every privileged Edge Function must verify the caller against the exact workspace in the request.
5. UPDATE policies need both a correct `USING` predicate and a `WITH CHECK` predicate.
6. Staff should only update the fields needed for their work. Prefer narrowly scoped RPCs for immutable or sensitive records.
7. Audit events must be attributable to the authenticated actor and must not be freely editable by ordinary users.
8. Role changes, invitations, exports, billing changes and ownership transfers must be audited.

## Required negative tests

- Anonymous user cannot read or mutate private venue data.
- Staff cannot edit product definitions, supplier records, task templates, roles or workspace settings by calling the Data API directly.
- A manager cannot promote themselves or another user to admin/owner.
- An admin cannot transfer ownership or change billing ownership.
- A user from venue A cannot read, create, update or delete rows in venue B by substituting IDs.
- A user removed from a workspace loses access after token/session handling is accounted for.
- A user who belongs to two venues can only act in the currently selected venue and cannot use a function's default/first membership accidentally.
- Staff can complete their own permitted shift checks without gaining permission to rewrite the underlying checklist template.
- Audit records cannot be rewritten or deleted by ordinary members.

## Implementation order

1. Confirm this matrix against real pub workflows.
2. Add role-aware RLS for existing tables without breaking the Chapmans workspace.
3. Replace broad staff writes with narrowly scoped operations where necessary.
4. Add direct REST/API negative tests using test accounts for every role.
5. Implement organisation/venue membership and explicit workspace selection.
6. Re-run Supabase security checks and verify all existing workflows end to end.
