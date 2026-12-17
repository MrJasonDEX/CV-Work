-- Expand portfolio projects into editable technical case studies.
-- Safe to apply more than once; existing project rows and RLS policies are preserved.

alter table public.cv_projects
  add column if not exists case_study_problem text,
  add column if not exists case_study_approach text,
  add column if not exists case_study_architecture text,
  add column if not exists case_study_contribution text,
  add column if not exists case_study_outcomes text,
  add column if not exists case_study_learnings text,
  add column if not exists technologies text,
  add column if not exists demo_url text;

comment on column public.cv_projects.case_study_problem is 'The problem or opportunity that motivated the project.';
comment on column public.cv_projects.case_study_approach is 'The approach and important design decisions.';
comment on column public.cv_projects.case_study_architecture is 'A plain-language overview of the technical architecture.';
comment on column public.cv_projects.case_study_contribution is 'The project owner contribution and responsibilities.';
comment on column public.cv_projects.case_study_outcomes is 'Verified outcomes or current project status; avoid invented metrics.';
comment on column public.cv_projects.case_study_learnings is 'Lessons learned and next improvements.';
comment on column public.cv_projects.technologies is 'Comma-separated technologies and tools used.';
comment on column public.cv_projects.demo_url is 'Optional HTTPS URL for a safe public demonstration.';

-- Rollback:
-- alter table public.cv_projects
--   drop column if exists case_study_problem,
--   drop column if exists case_study_approach,
--   drop column if exists case_study_architecture,
--   drop column if exists case_study_contribution,
--   drop column if exists case_study_outcomes,
--   drop column if exists case_study_learnings,
--   drop column if exists technologies,
--   drop column if exists demo_url;
