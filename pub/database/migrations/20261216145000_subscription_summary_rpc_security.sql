revoke all on public.platform_subscription_accounts from anon,authenticated;
revoke all on public.workspace_subscription_summary from anon,authenticated;

create or replace function public.workspace_subscription_summary()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_row record;
begin
 select sa.workspace_id,sa.plan_code,sa.lifecycle_status as status,sa.trial_ends_at,sa.venue_limit,sa.billing_email
 into v_row
 from public.subscription_accounts sa
 join public.workspace_members wm on wm.workspace_id=sa.workspace_id
 where wm.user_id=auth.uid() and wm.role='owner'
 order by wm.created_at limit 1;
 if not found then return null; end if;
 return jsonb_build_object('workspace_id',v_row.workspace_id,'plan_code',v_row.plan_code,'status',v_row.status,'trial_ends_at',v_row.trial_ends_at,'venue_limit',v_row.venue_limit,'billing_email',v_row.billing_email);
end;
$$;
revoke all on function public.workspace_subscription_summary() from public,anon;
grant execute on function public.workspace_subscription_summary() to authenticated;

create or replace function public.platform_list_subscriptions()
returns table(workspace_id uuid,plan_code text,lifecycle_status text,status text,trial_ends_at timestamptz,venue_limit integer,billing_email text,created_at timestamptz,updated_at timestamptz)
language plpgsql security definer set search_path=''
as $$
begin
 if not private.is_platform_admin() then raise exception 'Platform administrator access required'; end if;
 return query select sa.workspace_id,sa.plan_code,sa.lifecycle_status,sa.status,sa.trial_ends_at,sa.venue_limit,sa.billing_email,sa.created_at,sa.updated_at
 from public.subscription_accounts sa order by sa.created_at desc;
end;
$$;
revoke all on function public.platform_list_subscriptions() from public,anon;
grant execute on function public.platform_list_subscriptions() to authenticated;

create or replace function public.platform_get_subscription(p_workspace_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_row record;
begin
 if not private.is_platform_admin() then raise exception 'Platform administrator access required'; end if;
 select sa.workspace_id,sa.plan_code,sa.lifecycle_status,sa.status,sa.trial_ends_at,sa.venue_limit,sa.billing_email
 into v_row from public.subscription_accounts sa where sa.workspace_id=p_workspace_id;
 if not found then return null; end if;
 return jsonb_build_object('workspace_id',v_row.workspace_id,'plan_code',v_row.plan_code,'lifecycle_status',v_row.lifecycle_status,'status',v_row.status,'trial_ends_at',v_row.trial_ends_at,'venue_limit',v_row.venue_limit,'billing_email',v_row.billing_email);
end;
$$;
revoke all on function public.platform_get_subscription(uuid) from public,anon;
grant execute on function public.platform_get_subscription(uuid) to authenticated;