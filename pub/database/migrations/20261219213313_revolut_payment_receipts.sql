-- Immutable payment receipts for confirmed Revolut transfers.
create sequence if not exists public.workspace_payment_receipt_number_seq;
create table if not exists public.workspace_payment_receipts (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 payment_request_id uuid not null unique references public.workspace_payment_requests(id) on delete restrict,
 receipt_number text not null unique,venue_name text not null,billing_email text,plan_name text not null,
 amount_pence integer not null check(amount_pence>=0),currency text not null default 'gbp' check(currency='gbp'),
 payment_reference text not null,billing_period_start timestamptz,billing_period_end timestamptz,
 received_at timestamptz not null,payment_method text not null default 'Revolut Pro bank transfer',
 created_at timestamptz not null default now()
);
create index if not exists workspace_payment_receipts_workspace_created_idx on public.workspace_payment_receipts(workspace_id,received_at desc);
alter table public.workspace_payment_receipts enable row level security;
drop policy if exists "Venue admins and platform admins can read receipts" on public.workspace_payment_receipts;
create policy "Venue admins and platform admins can read receipts" on public.workspace_payment_receipts for select to authenticated
using(
 exists(select 1 from public.workspace_members wm where wm.workspace_id=workspace_payment_receipts.workspace_id and wm.user_id=(select auth.uid()) and wm.status='active' and wm.role in ('owner','admin'))
 or exists(select 1 from public.platform_admins pa where pa.user_id=(select auth.uid()) and pa.is_active)
);
grant select on public.workspace_payment_receipts to authenticated;
revoke all on sequence public.workspace_payment_receipt_number_seq from public,anon,authenticated;

create or replace function public.confirm_revolut_payment(p_request_id uuid,p_admin_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_request public.workspace_payment_requests%rowtype;v_workspace_name text;v_email text;v_plan_name text;v_received_at timestamptz:=now();v_receipt_number text;
begin
 if not exists(select 1 from public.platform_admins pa where pa.user_id=p_admin_id and pa.is_active) then raise exception 'not_authorized' using errcode='42501'; end if;
 select * into v_request from public.workspace_payment_requests where id=p_request_id for update;
 if not found then raise exception 'Payment request not found'; end if;
 if v_request.status<>'pending' then raise exception 'Payment request is not pending'; end if;
 if v_request.billing_period_end is not null and v_request.billing_period_end<=v_received_at then raise exception 'Payment request period has expired'; end if;
 select w.name into v_workspace_name from public.workspaces w where w.id=v_request.workspace_id;
 select ws.billing_email into v_email from public.workspace_subscriptions ws where ws.workspace_id=v_request.workspace_id;
 select p.name into v_plan_name from public.subscription_plans p where p.id=v_request.plan_id;
 if v_workspace_name is null or v_plan_name is null then raise exception 'Payment request details are incomplete'; end if;
 update public.workspace_payment_requests set status='paid',confirmed_by=p_admin_id,paid_at=v_received_at,updated_at=v_received_at where id=p_request_id;
 insert into public.workspace_subscriptions(workspace_id,plan_id,status,billing_provider,started_at,current_period_start,current_period_end,trial_ends_at,cancel_at_period_end,cancelled_at,created_by,updated_at)
 values(v_request.workspace_id,v_request.plan_id,'active','revolut',v_received_at,coalesce(v_request.billing_period_start,v_received_at),v_request.billing_period_end,null,false,null,p_admin_id,v_received_at)
 on conflict(workspace_id) do update set plan_id=excluded.plan_id,status='active',billing_provider='revolut',current_period_start=excluded.current_period_start,current_period_end=excluded.current_period_end,trial_ends_at=null,cancel_at_period_end=false,cancelled_at=null,updated_at=v_received_at;
 v_receipt_number:='TSR-'||to_char(v_received_at,'YYYY')||'-'||lpad(nextval('public.workspace_payment_receipt_number_seq')::text,6,'0');
 insert into public.workspace_payment_receipts(workspace_id,payment_request_id,receipt_number,venue_name,billing_email,plan_name,amount_pence,currency,payment_reference,billing_period_start,billing_period_end,received_at)
 values(v_request.workspace_id,v_request.id,v_receipt_number,v_workspace_name,v_email,v_plan_name,v_request.amount_pence,v_request.currency,v_request.payment_reference,v_request.billing_period_start,v_request.billing_period_end,v_received_at);
 insert into public.platform_audit_log(actor_user_id,action,entity_type,entity_id,details)
 values(p_admin_id,'revolut_payment_confirmed','workspace_payment_request',p_request_id::text,jsonb_build_object('workspace_id',v_request.workspace_id,'plan_id',v_request.plan_id,'amount_pence',v_request.amount_pence,'currency',v_request.currency,'payment_reference',v_request.payment_reference,'receipt_number',v_receipt_number));
 return v_request.workspace_id;
end;
$$;
revoke all on function public.confirm_revolut_payment(uuid,uuid) from public,anon,authenticated;
grant execute on function public.confirm_revolut_payment(uuid,uuid) to service_role;
