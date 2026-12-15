# BAR STOCK AI — Commercial readiness audit

**Audit date:** 15 December 2026  
**Project:** Supabase project `nrueqeftisjayvfdnqgo` (Bar Stock AI)  
**Scope:** Read-only review of the current public schema, RLS policies, table grants, authentication flow, Edge Functions and Supabase security/performance checks.

> This document records findings, not a claim that the product is production-ready. No database schema, RLS policy, user, setting or Edge Function was changed during this audit.

## Executive summary

The existing Chapmans workspace has a useful operational foundation, but it is not yet ready for self-service onboarding or external paying venues. The highest-priority work is to make staff permissions enforceable in the database, replace the incomplete self-registration flow, and redesign workspace selection and membership for a multi-tenant SaaS model.

## Findings

### Critical release blockers

#### 1. Staff permissions are enforced mainly by the interface

The current RLS policies for products, suppliers, stock orders, stock order items, shifts, tasks, task checks, events, handovers and maintenance generally check that the user belongs to the row's workspace. They do not consistently check the member's role.

The interface hides manager-only actions, but a signed-in staff member can call the Supabase Data API directly. UI-only role checks are not an authorisation boundary.

**Required work**
- Define a permission matrix for owner, admin, manager and staff.
- Enforce each permission in RLS or narrowly scoped database functions.
- Separate ordinary staff actions (for example completing an assigned checklist) from manager actions (for example editing task templates, deleting records or changing assignments).
- Test direct API attempts for every role, including cross-workspace IDs.

#### 2. The current self-registration flow does not create an access request

The browser's `signUp()` function creates an Auth user, then tells the user their request is pending. It does not insert an `access_requests` row. The current database has no public-schema trigger that creates one, and the current `access_requests` RLS policies expose SELECT only.

As a result, a new account can reach the “awaiting approval” screen without creating a request visible in the manager's pending-requests list.

**Required work**
- Until a proper tenant-aware onboarding flow exists, disable or clearly relabel self-registration and use controlled invitations.
- For the eventual SaaS flow, create a secure, verified onboarding request that identifies the intended organisation/venue and cannot let a user choose or attach themselves to another tenant.
- Add tests for email confirmation, duplicate requests, expired invitations, rejected requests and retry behaviour.

#### 3. The current account-management Edge Function assumes one workspace per user

The `admin-users` function selects the caller's first `workspace_members` row using `limit(1)`, then performs actions against that workspace. It does not accept and validate a specific workspace context.

That assumption will fail when an owner or manager belongs to multiple venues or organisations.

**Required work**
- Make workspace context explicit for every privileged operation.
- Verify the caller's role in that exact workspace on the server for every request.
- Enforce organisation-level versus venue-level permissions separately.
- Add tests for users belonging to multiple workspaces and attempts to target another tenant.

### High-priority security work

#### 4. Broad `anon` table grants exist on operational tables

The inspected table grants include `anon` privileges on several operational tables. Current policies are scoped to `authenticated`, so the grants alone do not prove anonymous row access, but they violate least-privilege expectations and make future policy mistakes more dangerous.

**Required work**
- Review grants table by table.
- Revoke unnecessary `anon` privileges from private operational data.
- Keep only explicitly public resources accessible to anonymous visitors.
- Re-test anonymous access after changes.

#### 5. Leaked-password protection is disabled

Supabase's security checks report that leaked-password protection is disabled.

**Required work**
- Enable leaked-password protection in the Auth security settings.
- Confirm the password policy and email confirmation settings.
- Test signup, sign-in and password recovery after the setting change.

#### 6. A SECURITY DEFINER RPC is exposed to authenticated callers

The `public.admin_review_signup(uuid,text,text)` function is SECURITY DEFINER and executable by `authenticated`. Its current body checks `auth.uid()`, confirms workspace-admin membership through `private.is_workspace_admin`, locks the request row, validates the role and limits admin/owner approval to the owner. Its empty search path is also a positive safeguard.

Supabase flags it because signed-in users can execute a SECURITY DEFINER function. The current checks are meaningful, but the function needs focused adversarial tests and a decision about whether it should remain exposed or be moved behind a controlled Edge Function.

**Required work**
- Test unauthorised users, staff, managers, admins and owners against approve/reject and role-escalation attempts.
- Keep the function's fixed search path and explicit authorisation checks if retained.
- Restrict execution or move it behind a server-side action if that produces a safer and clearer boundary.

### Performance and maintainability

#### 7. Twenty-one foreign keys are reported without covering indexes

The Supabase performance checks report 21 unindexed foreign keys, including references in access requests, audit logs, operations, stock, orders and user records.

**Required work**
- Review query patterns and existing indexes.
- Add targeted indexes for frequently joined or deleted referenced rows.
- Avoid blindly indexing every foreign key without checking overlap and write cost.

#### 8. Two indexes are currently reported as unused

The product category and stock movement product/created indexes are reported as unused. This may reflect the very early data volume and low usage.

**Required work**
- Reassess after real usage and query-plan review; do not drop indexes solely from an early unused-index report.

## Existing foundations observed

- The project is active and uses PostgreSQL 17.
- All inspected public application tables have RLS enabled.
- Workspace membership is already the basis of row isolation.
- The private `is_workspace_admin` helper checks the caller's membership and owner/admin role.
- The `admin_review_signup` RPC includes an authenticated-user check, workspace-admin check, role validation and row lock.
- The project currently has one workspace and the existing Chapmans operational dataset.
- The current Edge Functions are `admin-users` and `username-login`.

These are useful foundations, but they do not replace the release blockers above.

## Recommended build order

1. Write and approve the owner/admin/manager/staff permission matrix.
2. Repair the current Chapmans access-request/invitation flow without exposing self-service SaaS signup.
3. Add database-enforced role policies and direct-API negative tests.
4. Design organisation, venue, membership and workspace selection for multi-tenancy.
5. Migrate Chapmans into the new tenant model with a verified rollback and data-integrity plan.
6. Implement tenant-safe invitations, onboarding, exports and audit trails.
7. Add subscription state and billing only after tenant boundaries pass security tests.
8. Complete backup/restore, privacy, legal, support and operational readiness before accepting paying customers.

## Release rule

Do not enable public customer registration, paid subscriptions or external venue data until cross-tenant isolation, role enforcement, account recovery, invitation security, data export and backup/restore have passed documented tests.
