-- Ensure every newly created workspace gets exactly one owner membership and
-- default labour settings. Keep subscription creation inside create_workspace.
create or replace function private.add_workspace_creator_as_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.workspace_members (workspace_id, user_id, role, status)
  values (new.id, new.created_by, 'owner', 'active');

  insert into public.workspace_labour_settings (workspace_id)
  values (new.id)
  on conflict (workspace_id) do nothing;

  return new;
end;
$function$;

create or replace function public.create_workspace(p_name text, p_slug text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_workspace_id uuid;
  v_plan_id uuid;
  v_trial_days integer;
  v_email text;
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

  insert into public.workspaces(name, slug, created_by)
  values (trim(p_name), p_slug, v_user_id)
  returning id into v_workspace_id;

  -- The workspace trigger creates the owner membership and labour settings.
  select id, trial_days
    into v_plan_id, v_trial_days
  from public.subscription_plans
  where is_active = true
    and currency = 'gbp'
    and billing_interval = 'month'
  order by sort_order, price_amount
  limit 1;

  select email into v_email
  from auth.users
  where id = v_user_id;

  if v_plan_id is not null then
    insert into public.workspace_subscriptions(
      workspace_id, plan_id, status, billing_provider, billing_email,
      started_at, trial_ends_at, created_by
    )
    values (
      v_workspace_id, v_plan_id, 'trialing', 'manual', v_email, now(),
      case when coalesce(v_trial_days, 0) > 0
        then now() + make_interval(days => v_trial_days)
        else null
      end,
      v_user_id
    );
  end if;

  return v_workspace_id;
end;
$function$;

insert into public.workspace_labour_settings (workspace_id)
select w.id
from public.workspaces w
where not exists (
  select 1 from public.workspace_labour_settings l where l.workspace_id = w.id
);
