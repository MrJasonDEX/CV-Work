-- Phase 8: shift proof, training records and shift tip allocation.
alter table public.shift_tasks add column if not exists proof_photo_path text;
alter table public.shift_tasks add column if not exists signed_off_by uuid references auth.users(id);
alter table public.shift_tasks add column if not exists signed_off_at timestamptz;
create table if not exists public.staff_training_modules (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete cascade, title text not null, category text not null default 'Onboarding',
 instructions text, required boolean not null default true, validity_days integer check(validity_days is null or validity_days between 1 and 3650),
 active boolean not null default true, created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create index if not exists staff_training_modules_scope_idx on public.staff_training_modules(workspace_id,venue_id,active);
alter table public.staff_training_modules enable row level security;
revoke all on public.staff_training_modules from anon,authenticated;
grant select,insert,update,delete on public.staff_training_modules to authenticated;
drop policy if exists staff_training_modules_read on public.staff_training_modules;
create policy staff_training_modules_read on public.staff_training_modules for select to authenticated using(private.is_member(workspace_id));
drop policy if exists staff_training_modules_manage on public.staff_training_modules;
create policy staff_training_modules_manage on public.staff_training_modules for all to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));

create table if not exists public.staff_training_completions (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid references public.venues(id) on delete cascade, module_id uuid not null references public.staff_training_modules(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, completed_at timestamptz, expires_at timestamptz,
 status text not null default 'pending' check(status in ('pending','submitted','signed_off','expired')),
 submitted_at timestamptz, signed_off_by uuid references auth.users(id), signed_off_at timestamptz, notes text,
 created_at timestamptz not null default now(), unique(workspace_id,module_id,user_id)
);
create index if not exists staff_training_completions_scope_idx on public.staff_training_completions(workspace_id,user_id,status,expires_at);
alter table public.staff_training_completions enable row level security;
revoke all on public.staff_training_completions from anon,authenticated;
grant select,insert,update on public.staff_training_completions to authenticated;
drop policy if exists staff_training_completions_read on public.staff_training_completions;
create policy staff_training_completions_read on public.staff_training_completions for select to authenticated using(private.is_member(workspace_id) and (user_id=(select auth.uid()) or private.has_role(workspace_id,array['owner','manager']::text[])));
drop policy if exists staff_training_completions_submit on public.staff_training_completions;
create policy staff_training_completions_submit on public.staff_training_completions for insert to authenticated with check(private.is_member(workspace_id) and user_id=(select auth.uid()) and status in ('pending','submitted'));
drop policy if exists staff_training_completions_update on public.staff_training_completions;
create policy staff_training_completions_update on public.staff_training_completions for update to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[]) or (private.is_member(workspace_id) and user_id=(select auth.uid()))) with check(private.has_role(workspace_id,array['owner','manager']::text[]) or (private.is_member(workspace_id) and user_id=(select auth.uid()) and status in ('pending','submitted')));

create table if not exists public.shift_tip_pools (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade, shift_id uuid references public.shifts(id) on delete set null,
 trading_date date not null, shift_label text not null default 'Shift', total_tips numeric(12,2) not null check(total_tips>=0),
 distribution_method text not null default 'equal' check(distribution_method in ('equal','hours','points')),
 status text not null default 'draft' check(status in ('draft','approved')), notes text,
 created_by uuid not null references auth.users(id), approved_by uuid references auth.users(id), approved_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists shift_tip_pools_scope_idx on public.shift_tip_pools(workspace_id,venue_id,trading_date desc);
alter table public.shift_tip_pools enable row level security;
revoke all on public.shift_tip_pools from anon,authenticated;
grant select,insert,update on public.shift_tip_pools to authenticated;
create table if not exists public.shift_tip_allocations (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade,
 pool_id uuid not null references public.shift_tip_pools(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade,
 weight numeric(10,3) not null default 1 check(weight>0), amount numeric(12,2) not null default 0 check(amount>=0),
 created_at timestamptz not null default now(), unique(pool_id,user_id)
);
create index if not exists shift_tip_allocations_user_idx on public.shift_tip_allocations(workspace_id,user_id,pool_id);
alter table public.shift_tip_allocations enable row level security;
revoke all on public.shift_tip_allocations from anon,authenticated;
grant select,insert,update on public.shift_tip_allocations to authenticated;
drop policy if exists shift_tip_pools_read on public.shift_tip_pools;
create policy shift_tip_pools_read on public.shift_tip_pools for select to authenticated using(private.is_member(workspace_id) and (private.has_role(workspace_id,array['owner','manager']::text[]) or exists(select 1 from public.shift_tip_allocations a where a.pool_id=shift_tip_pools.id and a.user_id=(select auth.uid()))));
drop policy if exists shift_tip_pools_manage on public.shift_tip_pools;
create policy shift_tip_pools_manage on public.shift_tip_pools for insert to authenticated with check(private.has_role(workspace_id,array['owner','manager']::text[]) and created_by=(select auth.uid()));
drop policy if exists shift_tip_pools_update on public.shift_tip_pools;
create policy shift_tip_pools_update on public.shift_tip_pools for update to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));
drop policy if exists shift_tip_allocations_read on public.shift_tip_allocations;
create policy shift_tip_allocations_read on public.shift_tip_allocations for select to authenticated using(private.is_member(workspace_id) and (user_id=(select auth.uid()) or private.has_role(workspace_id,array['owner','manager']::text[])));
drop policy if exists shift_tip_allocations_manage on public.shift_tip_allocations;
create policy shift_tip_allocations_manage on public.shift_tip_allocations for all to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));
