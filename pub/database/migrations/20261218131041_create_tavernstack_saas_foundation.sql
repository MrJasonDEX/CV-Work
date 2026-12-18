-- Applied to Supabase project jtuujmfivkmwezwsckxm on 2026-12-18.
-- Source-controlled copy of the SQL already applied remotely.


create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'staff' check (role in ('owner','admin','manager','staff')),
  status text not null default 'active' check (status in ('pending','active','suspended')),
  joined_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create table public.access_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  message text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create or replace function private.is_workspace_member(p_workspace_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = p_workspace_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

create or replace function private.has_workspace_role(p_workspace_id uuid, p_roles text[])
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = p_workspace_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.role = any(p_roles)
  );
$$;

revoke all on function private.is_workspace_member(uuid) from public;
revoke all on function private.has_workspace_role(uuid,text[]) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_workspace_member(uuid) to authenticated;
grant execute on function private.has_workspace_role(uuid,text[]) to authenticated;

create or replace function public.create_workspace(p_name text, p_slug text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_workspace_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_name is null or length(trim(p_name)) not between 2 and 120 then
    raise exception 'Workspace name must be between 2 and 120 characters';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Use a lowercase URL slug with letters, numbers and hyphens';
  end if;

  insert into public.workspaces (name, slug, created_by)
  values (trim(p_name), p_slug, v_user_id)
  returning id into v_workspace_id;

  insert into public.workspace_members (workspace_id, user_id, role, status)
  values (v_workspace_id, v_user_id, 'owner', 'active');

  return v_workspace_id;
end;
$$;
revoke all on function public.create_workspace(text,text) from public, anon;
grant execute on function public.create_workspace(text,text) to authenticated;

create table public.stock_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 160),
  category text not null default 'Uncategorised',
  unit text not null default 'each',
  current_quantity numeric(12,3) not null default 0 check (current_quantity >= 0),
  par_level numeric(12,3) not null default 0 check (par_level >= 0),
  unit_cost numeric(12,2) check (unit_cost is null or unit_cost >= 0),
  barcode text,
  notes text,
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, name)
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  stock_item_id uuid not null references public.stock_items(id) on delete cascade,
  movement_type text not null check (movement_type in ('delivery','sale','waste','adjustment','transfer_in','transfer_out')),
  quantity numeric(12,3) not null check (quantity > 0),
  unit_cost numeric(12,2) check (unit_cost is null or unit_cost >= 0),
  reason text,
  reference text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.handover_notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  body text not null,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'open' check (status in ('open','in_progress','resolved','archived')),
  created_by uuid not null references auth.users(id),
  assigned_to uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.maintenance_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  description text,
  location text,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'open' check (status in ('open','in_progress','waiting','completed','cancelled')),
  assigned_to uuid references auth.users(id),
  reported_by uuid not null references auth.users(id),
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.checklist_templates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  description text,
  frequency text not null default 'daily' check (frequency in ('opening','closing','daily','weekly','monthly','custom')),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.checklist_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  template_id uuid references public.checklist_templates(id) on delete set null,
  template_name text not null,
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  status text not null default 'in_progress' check (status in ('in_progress','completed','cancelled')),
  completed_by uuid references auth.users(id),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  order_number text not null,
  supplier_name text not null,
  status text not null default 'draft' check (status in ('draft','submitted','part_received','received','cancelled')),
  notes text,
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  created_by uuid not null references auth.users(id),
  submitted_at timestamptz,
  received_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, order_number)
);

create table public.purchase_order_lines (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  stock_item_id uuid references public.stock_items(id) on delete set null,
  item_name text not null,
  quantity numeric(12,3) not null check (quantity > 0),
  unit text not null default 'each',
  unit_cost numeric(12,2) not null default 0 check (unit_cost >= 0),
  line_total numeric(12,2) generated always as (round(quantity * unit_cost, 2)) stored
);

create index stock_items_workspace_idx on public.stock_items(workspace_id, is_active);
create index stock_movements_workspace_created_idx on public.stock_movements(workspace_id, created_at desc);
create index handover_notes_workspace_status_idx on public.handover_notes(workspace_id, status, created_at desc);
create index maintenance_tasks_workspace_status_idx on public.maintenance_tasks(workspace_id, status, due_at);
create index checklist_runs_workspace_started_idx on public.checklist_runs(workspace_id, started_at desc);
create index purchase_orders_workspace_created_idx on public.purchase_orders(workspace_id, created_at desc);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.access_requests enable row level security;
alter table public.stock_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.handover_notes enable row level security;
alter table public.maintenance_tasks enable row level security;
alter table public.checklist_templates enable row level security;
alter table public.checklist_runs enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_lines enable row level security;

create policy "profiles_select_self" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles_insert_self" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles_update_self" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "workspaces_select_members" on public.workspaces for select to authenticated using (private.is_workspace_member(id));
create policy "workspaces_update_managers" on public.workspaces for update to authenticated using (private.has_workspace_role(id, array['owner','admin'])) with check (private.has_workspace_role(id, array['owner','admin']));

create policy "members_select_workspace" on public.workspace_members for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "members_manage_owner_admin" on public.workspace_members for insert to authenticated with check (
  private.has_workspace_role(workspace_id, array['owner','admin'])
  and (role <> 'owner' or private.has_workspace_role(workspace_id, array['owner']))
);
create policy "members_update_owner_admin" on public.workspace_members for update to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin']))
with check (private.has_workspace_role(workspace_id, array['owner']) or role not in ('owner','admin'));
create policy "members_remove_owner_admin" on public.workspace_members for delete to authenticated using (
  private.has_workspace_role(workspace_id, array['owner','admin']) and user_id <> (select auth.uid())
);

create policy "access_requests_insert_self" on public.access_requests for insert to authenticated with check (user_id = (select auth.uid()));
create policy "access_requests_select_self_or_manager" on public.access_requests for select to authenticated using (
  user_id = (select auth.uid()) or private.has_workspace_role(workspace_id, array['owner','admin','manager'])
);
create policy "access_requests_review_managers" on public.access_requests for update to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','manager']))
with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));

create policy "stock_items_select_members" on public.stock_items for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "stock_items_manage_admins" on public.stock_items for all to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','manager']))
with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));

create policy "stock_movements_select_members" on public.stock_movements for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "stock_movements_insert_members" on public.stock_movements for insert to authenticated with check (
  created_by = (select auth.uid()) and private.is_workspace_member(workspace_id)
);

create policy "handover_select_members" on public.handover_notes for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "handover_insert_members" on public.handover_notes for insert to authenticated with check (created_by = (select auth.uid()) and private.is_workspace_member(workspace_id));
create policy "handover_update_managers" on public.handover_notes for update to authenticated using (
  private.has_workspace_role(workspace_id, array['owner','admin','manager']) or created_by = (select auth.uid())
) with check (private.is_workspace_member(workspace_id));

create policy "maintenance_select_members" on public.maintenance_tasks for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "maintenance_insert_members" on public.maintenance_tasks for insert to authenticated with check (reported_by = (select auth.uid()) and private.is_workspace_member(workspace_id));
create policy "maintenance_update_members" on public.maintenance_tasks for update to authenticated using (
  private.has_workspace_role(workspace_id, array['owner','admin','manager']) or reported_by = (select auth.uid()) or assigned_to = (select auth.uid())
) with check (private.is_workspace_member(workspace_id));

create policy "checklist_templates_select_members" on public.checklist_templates for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "checklist_templates_manage_managers" on public.checklist_templates for all to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','manager']))
with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));

create policy "checklist_runs_select_members" on public.checklist_runs for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "checklist_runs_insert_members" on public.checklist_runs for insert to authenticated with check (private.is_workspace_member(workspace_id));
create policy "checklist_runs_update_members" on public.checklist_runs for update to authenticated using (private.is_workspace_member(workspace_id)) with check (private.is_workspace_member(workspace_id));

create policy "purchase_orders_select_members" on public.purchase_orders for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "purchase_orders_manage_managers" on public.purchase_orders for all to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','manager']))
with check (private.has_workspace_role(workspace_id, array['owner','admin','manager']));

create policy "purchase_order_lines_select_members" on public.purchase_order_lines for select to authenticated using (
  exists (select 1 from public.purchase_orders po where po.id = purchase_order_id and private.is_workspace_member(po.workspace_id))
);
create policy "purchase_order_lines_manage_managers" on public.purchase_order_lines for all to authenticated
using (
  exists (select 1 from public.purchase_orders po where po.id = purchase_order_id and private.has_workspace_role(po.workspace_id, array['owner','admin','manager']))
)
with check (
  exists (select 1 from public.purchase_orders po where po.id = purchase_order_id and private.has_workspace_role(po.workspace_id, array['owner','admin','manager']))
);

grant select, insert, update on public.profiles to authenticated;
grant select, update on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select, insert, update on public.access_requests to authenticated;
grant select, insert, update, delete on public.stock_items to authenticated;
grant select, insert on public.stock_movements to authenticated;
grant select, insert, update on public.handover_notes to authenticated;
grant select, insert, update on public.maintenance_tasks to authenticated;
grant select, insert, update, delete on public.checklist_templates to authenticated;
grant select, insert, update on public.checklist_runs to authenticated;
grant select, insert, update, delete on public.purchase_orders to authenticated;
grant select, insert, update, delete on public.purchase_order_lines to authenticated;

grant usage, select on all sequences in schema public to authenticated;

