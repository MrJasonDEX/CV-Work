alter table public.subscription_accounts add column if not exists lifecycle_status text;
update public.subscription_accounts
set lifecycle_status=case when status in ('past_due','suspended') then 'paused' else status end
where lifecycle_status is null;
alter table public.subscription_accounts alter column lifecycle_status set not null;
do $$
begin
 if not exists(select 1 from pg_constraint where conname='subscription_accounts_lifecycle_status_check' and conrelid='public.subscription_accounts'::regclass) then
  alter table public.subscription_accounts add constraint subscription_accounts_lifecycle_status_check check(lifecycle_status in ('trial','active','paused','cancelled'));
 end if;
end;
$$;
create or replace function private.sync_subscription_lifecycle_status()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if TG_OP='INSERT' then
  if NEW.lifecycle_status is null then NEW.lifecycle_status:=case when NEW.status in ('past_due','suspended') then 'paused' else NEW.status end; end if;
 elsif NEW.lifecycle_status is distinct from OLD.lifecycle_status then
  NEW.status:=case when NEW.lifecycle_status='paused' then 'suspended' else NEW.lifecycle_status end;
 elsif NEW.status is distinct from OLD.status then
  NEW.lifecycle_status:=case when NEW.status in ('past_due','suspended') then 'paused' else NEW.status end;
 end if;
 return NEW;
end;
$$;
drop trigger if exists sync_subscription_lifecycle_status on public.subscription_accounts;
create trigger sync_subscription_lifecycle_status before insert or update on public.subscription_accounts for each row execute function private.sync_subscription_lifecycle_status();

create or replace function private.workspace_feature_enabled(p_workspace_id uuid,p_feature text)
returns boolean language plpgsql stable security definer set search_path=''
as $$
declare v_features jsonb; v_status text; v_trial timestamptz;
begin
 select sp.features,sa.lifecycle_status,sa.trial_ends_at into v_features,v_status,v_trial
 from public.subscription_accounts sa join public.subscription_plans sp on sp.code=sa.plan_code
 where sa.workspace_id=p_workspace_id limit 1;
 if not found then return true; end if;
 if v_status in ('paused','cancelled') or (v_status='trial' and (v_trial is null or v_trial<=now())) then return false; end if;
 return coalesce((v_features->>p_feature)::boolean,false);
end;
$$;
create or replace function public.workspace_access_state()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_workspace uuid; v_status text; v_trial timestamptz; v_features jsonb; v_days integer; v_read_only boolean;
begin
 select wm.workspace_id into v_workspace from public.workspace_members wm where wm.user_id=auth.uid() limit 1;
 if v_workspace is null then return null; end if;
 select sa.lifecycle_status,sa.trial_ends_at,sp.features into v_status,v_trial,v_features
 from public.subscription_accounts sa left join public.subscription_plans sp on sp.code=sa.plan_code
 where sa.workspace_id=v_workspace limit 1;
 if not found then return jsonb_build_object('status','active','trial_ends_at',null,'days_left',null,'read_only',false,'features',jsonb_build_object()); end if;
 v_days:=case when v_trial is null then null else greatest(0,ceil(extract(epoch from (v_trial-now()))/86400)::integer) end;
 v_read_only:=v_status in ('paused','cancelled') or (v_status='trial' and (v_trial is null or v_trial<=now()));
 return jsonb_build_object('status',v_status,'trial_ends_at',v_trial,'days_left',v_days,'read_only',v_read_only,'features',coalesce(v_features,'{}'::jsonb));
end;
$$;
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
 select sa.lifecycle_status,sa.trial_ends_at,sa.venue_limit,sp.venue_limit into v_status,v_trial,v_limit,v_plan_limit
 from public.subscription_accounts sa left join public.subscription_plans sp on sp.code=sa.plan_code
 where sa.workspace_id=v_workspace limit 1;
 if not found then if TG_OP='DELETE' then return OLD; else return NEW; end if; end if;
 if v_status in ('paused','cancelled') or (v_status='trial' and (v_trial is null or v_trial<=now())) then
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
