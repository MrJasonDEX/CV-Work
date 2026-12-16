-- Phase 8: configured staff drink allowances deducted from stock movements.
create table if not exists public.staff_drink_allowances (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 product_id uuid not null references public.products(id) on delete cascade,
 quantity_per_day numeric(10,3) not null default 1 check(quantity_per_day>0),
 active boolean not null default true,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 unique(workspace_id,venue_id,product_id)
);
alter table public.staff_drink_allowances enable row level security;
revoke all on public.staff_drink_allowances from anon,authenticated;
grant select,insert,update,delete on public.staff_drink_allowances to authenticated;
drop policy if exists staff_drink_allowances_read on public.staff_drink_allowances;
create policy staff_drink_allowances_read on public.staff_drink_allowances for select to authenticated using(private.is_member(workspace_id));
drop policy if exists staff_drink_allowances_manage on public.staff_drink_allowances;
create policy staff_drink_allowances_manage on public.staff_drink_allowances for all to authenticated using(private.has_role(workspace_id,array['owner','manager']::text[])) with check(private.has_role(workspace_id,array['owner','manager']::text[]));

create table if not exists public.staff_drink_logs (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 venue_id uuid not null references public.venues(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 product_id uuid not null references public.products(id) on delete restrict,
 quantity numeric(10,3) not null check(quantity>0),
 trading_date date not null default current_date,
 notes text,
 created_at timestamptz not null default now()
);
create index if not exists staff_drink_logs_user_day_idx on public.staff_drink_logs(workspace_id,venue_id,user_id,trading_date);
alter table public.staff_drink_logs enable row level security;
revoke all on public.staff_drink_logs from anon,authenticated;
grant select,insert on public.staff_drink_logs to authenticated;
drop policy if exists staff_drink_logs_read on public.staff_drink_logs;
create policy staff_drink_logs_read on public.staff_drink_logs for select to authenticated using(private.is_member(workspace_id) and (user_id=(select auth.uid()) or private.has_role(workspace_id,array['owner','manager']::text[])));
drop policy if exists staff_drink_logs_insert on public.staff_drink_logs;
create policy staff_drink_logs_insert on public.staff_drink_logs for insert to authenticated with check(private.is_member(workspace_id) and user_id=(select auth.uid()));

create or replace function public.record_staff_drink(p_venue_id uuid,p_product_id uuid,p_quantity numeric,p_notes text default null)
returns uuid language plpgsql security invoker set search_path=''
as $$
declare v_workspace uuid;v_limit numeric;v_used numeric;v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in to record a staff drink'; end if;
 if p_quantity is null or p_quantity<=0 then raise exception 'Enter a valid quantity'; end if;
 select workspace_id into v_workspace from public.venues where id=p_venue_id and active=true;
 if v_workspace is null or not private.is_member(v_workspace) then raise exception 'Venue not found or access denied'; end if;
 select quantity_per_day into v_limit from public.staff_drink_allowances where workspace_id=v_workspace and venue_id=p_venue_id and product_id=p_product_id and active=true;
 if v_limit is null then raise exception 'No staff drink allowance is configured for this product'; end if;
 select coalesce(sum(quantity),0) into v_used from public.staff_drink_logs where workspace_id=v_workspace and venue_id=p_venue_id and user_id=auth.uid() and product_id=p_product_id and trading_date=current_date;
 if v_used+p_quantity>v_limit then raise exception 'This would exceed your daily staff drink allowance of %',v_limit; end if;
 perform public.record_stock_movement(p_product_id,p_venue_id,'staff_drink',-p_quantity,'Staff drink: '||coalesce(p_notes,''));
 insert into public.staff_drink_logs(workspace_id,venue_id,user_id,product_id,quantity,notes) values(v_workspace,p_venue_id,auth.uid(),p_product_id,p_quantity,nullif(trim(coalesce(p_notes,'')),'')) returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.record_staff_drink(uuid,uuid,numeric,text) from public,anon;
grant execute on function public.record_staff_drink(uuid,uuid,numeric,text) to authenticated;

drop trigger if exists aaa_workspace_subscription_guard on public.staff_drink_allowances;
create trigger aaa_workspace_subscription_guard before insert or update or delete on public.staff_drink_allowances for each row execute function private.enforce_workspace_subscription_write();
drop trigger if exists aaa_workspace_subscription_guard on public.staff_drink_logs;
create trigger aaa_workspace_subscription_guard before insert or update or delete on public.staff_drink_logs for each row execute function private.enforce_workspace_subscription_write();
