# Database migrations

All database changes belong here as ordered, timestamped SQL migrations.

## Rules

- One coherent schema change per migration.
- Prefer additive changes; destructive changes must be explicit and reviewed.
- Include constraints, indexes, grants and Row Level Security policies with the feature they protect.
- Never rely on frontend-only permission checks.
- Keep migrations safe to run once through the Supabase migration workflow.
- Do not put secrets, service-role keys or production data in this directory.

The initial clean rebuild starts with no application schema. The first migration will define the company, venue, membership and role foundations before feature tables are introduced.
