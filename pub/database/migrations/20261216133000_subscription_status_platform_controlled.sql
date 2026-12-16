drop policy if exists subscription_accounts_insert on public.subscription_accounts;
drop policy if exists subscription_accounts_update on public.subscription_accounts;
drop policy if exists subscription_accounts_delete on public.subscription_accounts;
drop policy if exists subscription_accounts_read on public.subscription_accounts;
create policy subscription_accounts_read on public.subscription_accounts for select to authenticated using (private.has_role(workspace_id,array['owner']::text[]));
