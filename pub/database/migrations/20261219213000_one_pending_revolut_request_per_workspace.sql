-- A venue must have at most one unpaid Revolut payment request at a time.
do $$
begin
  if exists (
    select 1
    from public.workspace_payment_requests
    where status = 'pending'
    group by workspace_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate pending payment requests exist; reconcile them before applying this index.';
  end if;
end;
$$;
create unique index if not exists workspace_payment_requests_one_pending_per_workspace_uidx
  on public.workspace_payment_requests(workspace_id)
  where status = 'pending';
