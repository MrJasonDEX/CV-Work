alter table public.subscription_plans
 add column if not exists staff_limit integer not null default 5,
 add column if not exists features jsonb not null default '{}'::jsonb;

update public.subscription_plans set staff_limit=5,features='{"inventory":true,"stocktake":true,"orders":true,"team":true,"operations":true,"handovers":true,"maintenance":true,"reports":true,"rota":false,"finance":false,"compliance":false,"cellar":false,"performance":false,"supplierprices":false,"integrations":false,"ai_tools":false,"events":false,"waste":false,"head_office":false,"multi_venue":false}'::jsonb where code='starter';
update public.subscription_plans set staff_limit=25,features='{"inventory":true,"stocktake":true,"orders":true,"team":true,"operations":true,"handovers":true,"maintenance":true,"reports":true,"rota":true,"finance":true,"compliance":true,"cellar":true,"performance":true,"supplierprices":true,"integrations":true,"ai_tools":true,"events":true,"waste":true,"head_office":false,"multi_venue":false}'::jsonb where code='professional';
update public.subscription_plans set staff_limit=100,features='{"inventory":true,"stocktake":true,"orders":true,"team":true,"operations":true,"handovers":true,"maintenance":true,"reports":true,"rota":true,"finance":true,"compliance":true,"cellar":true,"performance":true,"supplierprices":true,"integrations":true,"ai_tools":true,"events":true,"waste":true,"head_office":true,"multi_venue":true}'::jsonb where code='enterprise';

create table if not exists public.access_requests (
 id uuid primary key default gen_random_uuid(),
 name text not null, venue_name text not null, email text not null, phone text,
 plan_code text not null references public.subscription_plans(code),
 message text, status text not null default 'new' check (status in ('new','contacted','converted','closed')),
 ip_hash text not null, admin_notes text, contacted_at timestamptz,
 converted_workspace_id uuid references public.workspaces(id) on delete set null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists access_requests_created_idx on public.access_requests(created_at desc);
create index if not exists access_requests_ip_idx on public.access_requests(ip_hash,created_at desc);
alter table public.access_requests enable row level security;
revoke all on public.access_requests from anon,authenticated;
grant select,update on public.access_requests to authenticated;
drop policy if exists access_requests_platform_admin_read on public.access_requests;
create policy access_requests_platform_admin_read on public.access_requests for select to authenticated using (private.is_platform_admin());
drop policy if exists access_requests_platform_admin_update on public.access_requests;
create policy access_requests_platform_admin_update on public.access_requests for update to authenticated using (private.is_platform_admin()) with check (private.is_platform_admin());

create or replace function private.submit_access_request(p_name text,p_venue_name text,p_email text,p_phone text,p_plan_code text,p_message text,p_website text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_headers jsonb; v_ip text; v_hash text; v_email text; v_id uuid;
begin
 if nullif(trim(coalesce(p_website,'')),'') is not null then return jsonb_build_object('ok',true); end if;
 if nullif(trim(coalesce(p_name,'')),'') is null or nullif(trim(coalesce(p_venue_name,'')),'') is null then raise exception 'Enter your name and venue name'; end if;
 v_email:=lower(trim(coalesce(p_email,'')));
 if v_email !~ '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$' then raise exception 'Enter a valid email address'; end if;
 if length(coalesce(p_message,''))>3000 then raise exception 'Message must be 3,000 characters or fewer'; end if;
 if not exists(select 1 from public.subscription_plans p where p.code=p_plan_code and p.active=true) then raise exception 'Choose an available plan'; end if;
 v_headers:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 v_ip:=split_part(coalesce(v_headers->>'x-forwarded-for',v_headers->>'cf-connecting-ip',v_headers->>'x-real-ip','unknown'),',',1);
 v_hash:=encode(extensions.digest(convert_to(coalesce(nullif(trim(v_ip),''),'unknown'),'UTF8'),'sha256'),'hex');
 if (select count(*) from public.access_requests r where r.ip_hash=v_hash and r.created_at>now()-interval '24 hours')>=3
    or (select count(*) from public.access_requests r where lower(r.email)=v_email and r.created_at>now()-interval '24 hours')>=3 then
   raise exception 'Too many requests have been sent. Please try again tomorrow or contact us directly.';
 end if;
 insert into public.access_requests(name,venue_name,email,phone,plan_code,message,ip_hash)
 values(trim(p_name),trim(p_venue_name),v_email,nullif(trim(coalesce(p_phone,'')),''),p_plan_code,nullif(trim(coalesce(p_message,'')),''),v_hash)
 returning id into v_id;
 return jsonb_build_object('ok',true,'request_id',v_id);
end;
$$;
revoke all on function private.submit_access_request(text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function private.submit_access_request(text,text,text,text,text,text,text) to anon,authenticated;
create or replace function public.submit_access_request(p_name text,p_venue_name text,p_email text,p_phone text,p_plan_code text,p_message text,p_website text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.submit_access_request(p_name,p_venue_name,p_email,p_phone,p_plan_code,p_message,p_website) $$;
revoke all on function public.submit_access_request(text,text,text,text,text,text,text) from public;
grant execute on function public.submit_access_request(text,text,text,text,text,text,text) to anon,authenticated;

create or replace function private.workspace_feature_enabled(p_workspace_id uuid,p_feature text)
returns boolean language plpgsql stable security definer set search_path=''
as $$
declare v_features jsonb; v_status text; v_trial timestamptz;
begin
 select sp.features,sa.status,sa.trial_ends_at into v_features,v_status,v_trial
 from public.subscription_accounts sa join public.subscription_plans sp on sp.code=sa.plan_code
 where sa.workspace_id=p_workspace_id limit 1;
 if not found then return true; end if;
 if v_status in ('paused','cancelled','past_due','suspended') or (v_status='trial' and (v_trial is null or v_trial<=now())) then return false; end if;
 return coalesce((v_features->>p_feature)::boolean,false);
end;
$$;
revoke all on function private.workspace_feature_enabled(uuid,text) from public,anon,authenticated;

create or replace function public.workspace_feature_access(p_feature text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_workspace uuid;
begin
 select wm.workspace_id into v_workspace from public.workspace_members wm where wm.user_id=auth.uid() limit 1;
 if v_workspace is null then return false; end if;
 return private.workspace_feature_enabled(v_workspace,p_feature);
end;
$$;
revoke all on function public.workspace_feature_access(text) from public,anon;
grant execute on function public.workspace_feature_access(text) to authenticated;

create or replace function public.workspace_access_state()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_workspace uuid; v_status text; v_trial timestamptz; v_features jsonb; v_days integer; v_read_only boolean;
begin
 select wm.workspace_id into v_workspace from public.workspace_members wm where wm.user_id=auth.uid() limit 1;
 if v_workspace is null then return null; end if;
 select sa.status,sa.trial_ends_at,sp.features into v_status,v_trial,v_features
 from public.subscription_accounts sa left join public.subscription_plans sp on sp.code=sa.plan_code
 where sa.workspace_id=v_workspace limit 1;
 if not found then return jsonb_build_object('status','active','trial_ends_at',null,'days_left',null,'read_only',false,'features',jsonb_build_object()); end if;
 v_days:=case when v_trial is null then null else greatest(0,ceil(extract(epoch from (v_trial-now()))/86400)::integer) end;
 v_read_only:=v_status in ('paused','cancelled','past_due','suspended') or (v_status='trial' and (v_trial is null or v_trial<=now()));
 return jsonb_build_object('status',v_status,'trial_ends_at',v_trial,'days_left',v_days,'read_only',v_read_only,'features',coalesce(v_features,'{}'::jsonb));
end;
$$;
revoke all on function public.workspace_access_state() from public,anon;
grant execute on function public.workspace_access_state() to authenticated;

create or replace function private.enforce_workspace_subscription_write()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_workspace uuid; v_status text; v_trial timestamptz; v_limit integer; v_count integer; v_plan_limit integer;
begin
 if private.is_platform_admin() then if TG_OP='DELETE' then return OLD; else return NEW; end if; end if;
 if TG_TABLE_NAME='workspaces' then
  if TG_OP='DELETE' then v_workspace:=OLD.id; else v_workspace:=NEW.id; end if;
 else
  if TG_OP='DELETE' then v_workspace:=OLD.workspace_id; else v_workspace:=NEW.workspace_id; end if;
 end if;
 if v_workspace is null then if TG_OP='DELETE' then return OLD; else return NEW; end if; end if;
 select sa.status,sa.trial_ends_at,sa.venue_limit,sp.venue_limit into v_status,v_trial,v_limit,v_plan_limit
 from public.subscription_accounts sa left join public.subscription_plans sp on sp.code=sa.plan_code
 where sa.workspace_id=v_workspace limit 1;
 if not found then if TG_OP='DELETE' then return OLD; else return NEW; end if; end if;
 if v_status in ('paused','cancelled','past_due','suspended') or (v_status='trial' and (v_trial is null or v_trial<=now())) then
  raise exception 'This workspace is read-only because its trial has ended or its account is paused. Contact TavernStack to continue.';
 end if;
 if TG_TABLE_NAME='venues' and (TG_OP='INSERT' or (TG_OP='UPDATE' and coalesce(NEW.active,false) and not coalesce(OLD.active,false))) then
  select count(*) into v_count from public.venues where workspace_id=v_workspace and active=true;
  if v_count>=least(coalesce(v_limit,v_plan_limit,1),coalesce(v_plan_limit,v_limit,1)) then raise exception 'Your venue allowance has been reached. Contact us to upgrade your plan.'; end if;
 end if;
 if TG_TABLE_NAME='workspace_members' and (TG_OP='INSERT' or (TG_OP='UPDATE' and NEW.role is distinct from OLD.role)) and NEW.role<>'owner' then
  select count(*) into v_count from public.workspace_members where workspace_id=v_workspace and role<>'owner';
  select sp.staff_limit into v_plan_limit from public.subscription_accounts sa join public.subscription_plans sp on sp.code=sa.plan_code where sa.workspace_id=v_workspace;
  if v_count>=coalesce(v_plan_limit,5) then raise exception 'Your staff allowance has been reached. Contact us to upgrade your plan.'; end if;
 end if;
 if TG_OP='DELETE' then return OLD; else return NEW; end if;
end;
$$;
revoke all on function private.enforce_workspace_subscription_write() from public,anon,authenticated;

do $$
declare r record;
begin
 for r in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind='r'
 and exists(select 1 from information_schema.columns col where col.table_schema='public' and col.table_name=c.relname and col.column_name='workspace_id')
 and c.relname not in ('subscription_accounts','audit_log')
 loop
  execute format('drop trigger if exists ts_workspace_subscription_guard on public.%I',r.relname);
  execute format('create trigger ts_workspace_subscription_guard before insert or update or delete on public.%I for each row execute function private.enforce_workspace_subscription_write()',r.relname);
 end loop;
 if to_regclass('public.workspaces') is not null then
  execute 'drop trigger if exists ts_workspace_subscription_guard on public.workspaces';
  execute 'create trigger ts_workspace_subscription_guard before update or delete on public.workspaces for each row execute function private.enforce_workspace_subscription_write()';
 end if;
end;
$$;

create or replace function private.enforce_workspace_feature_write()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_workspace uuid;
begin
 if private.is_platform_admin() then if TG_OP='DELETE' then return OLD; else return NEW; end if; end if;
 if TG_OP='DELETE' then v_workspace:=OLD.workspace_id; else v_workspace:=NEW.workspace_id; end if;
 if v_workspace is not null and not private.workspace_feature_enabled(v_workspace,TG_ARGV[0]) then
  raise exception 'This feature is not included in your current plan. Contact us to upgrade.';
 end if;
 if TG_OP='DELETE' then return OLD; else return NEW; end if;
end;
$$;
revoke all on function private.enforce_workspace_feature_write() from public,anon,authenticated;

do $$
declare r record;
begin
 for r in select * from (values
  ('rota_shifts','rota'),('rota_requests','rota'),('shift_swap_requests','rota'),('staff_availability','rota'),
  ('expense_records','finance'),('daily_sales','finance'),('shift_cashups','finance'),('payroll_adjustments','finance'),
  ('compliance_logs','compliance'),('venue_documents','compliance'),
  ('cellar_line_checks','cellar'),
  ('integration_connections','integrations'),('integration_credentials','integrations'),('integration_oauth_states','integrations'),('integration_sync_runs','integrations'),
  ('ai_processing_jobs','ai_tools'),('ai_provider_connections','ai_tools'),
  ('pub_events','events'),('waste_records','waste')
 ) as x(table_name,feature)
 loop
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name=r.table_name and column_name='workspace_id') then
   execute format('drop trigger if exists ts_plan_feature_guard on public.%I',r.table_name);
   execute format('create trigger ts_plan_feature_guard before insert or update or delete on public.%I for each row execute function private.enforce_workspace_feature_write(%L)',r.table_name,r.feature);
  end if;
 end loop;
end;
$$;

drop policy if exists workspace_members_platform_admin_read on public.workspace_members;
create policy workspace_members_platform_admin_read on public.workspace_members for select to authenticated using (private.is_platform_admin());
drop policy if exists audit_log_platform_admin_read on public.audit_log;
create policy audit_log_platform_admin_read on public.audit_log for select to authenticated using (private.is_platform_admin());

create or replace function private.platform_create_customer_workspace(p_company_name text,p_venue_name text,p_owner_email text,p_plan_code text default 'starter',p_trial_days integer default 14,p_venue_limit integer default 1,p_admin_notes text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user_id uuid;v_workspace_id uuid;v_venue_id uuid;v_plan public.subscription_plans%rowtype;v_days integer:=greatest(0,least(coalesce(p_trial_days,14),90));
begin
 if not private.is_platform_admin() then raise exception 'Platform administrator access required';end if;
 if nullif(trim(p_company_name),'') is null or nullif(trim(p_venue_name),'') is null then raise exception 'Company and first venue names are required';end if;
 select id into v_user_id from auth.users where lower(email)=lower(trim(p_owner_email)) limit 1;
 if v_user_id is null then raise exception 'No registered TavernStack account found for that email. Ask the owner to register first.';end if;
 select * into v_plan from public.subscription_plans where code=p_plan_code and active=true;
 if not found then raise exception 'Choose an active subscription plan';end if;
 if exists(select 1 from public.workspace_members where user_id=v_user_id) then raise exception 'This account already belongs to a workspace. Use subscription management for an existing customer.';end if;
 insert into public.workspaces(name,created_by) values(trim(p_company_name),v_user_id) returning id into v_workspace_id;
 insert into public.venues(workspace_id,name) values(v_workspace_id,trim(p_venue_name)) returning id into v_venue_id;
 insert into public.workspace_members(workspace_id,user_id,role,email) values(v_workspace_id,v_user_id,'owner',lower(trim(p_owner_email)));
 insert into public.subscription_accounts(workspace_id,plan_code,status,trial_started_at,trial_ends_at,billing_email,venue_limit,admin_notes,billing_provider)
 values(v_workspace_id,p_plan_code,case when v_days>0 then 'trial' else 'active' end,case when v_days>0 then now() else null end,case when v_days>0 then now()+make_interval(days=>v_days) else null end,lower(trim(p_owner_email)),least(v_plan.venue_limit,greatest(1,coalesce(p_venue_limit,v_plan.venue_limit))),p_admin_notes,'manual');
 return jsonb_build_object('workspace_id',v_workspace_id,'venue_id',v_venue_id,'owner_user_id',v_user_id,'trial_days',v_days);
end;
$$;
revoke all on function private.platform_create_customer_workspace(text,text,text,text,integer,integer,text) from public,anon,authenticated;
grant execute on function private.platform_create_customer_workspace(text,text,text,text,integer,integer,text) to authenticated;
create or replace function public.platform_create_customer_workspace(p_company_name text,p_venue_name text,p_owner_email text,p_plan_code text default 'starter',p_trial_days integer default 14,p_venue_limit integer default 1,p_admin_notes text default null)
returns jsonb language sql security invoker set search_path=''
as $$ select private.platform_create_customer_workspace(p_company_name,p_venue_name,p_owner_email,p_plan_code,p_trial_days,p_venue_limit,p_admin_notes) $$;
revoke all on function public.platform_create_customer_workspace(text,text,text,text,integer,integer,text) from public,anon;
grant execute on function public.platform_create_customer_workspace(text,text,text,text,integer,integer,text) to authenticated;
