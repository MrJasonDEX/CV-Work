-- Lock down dormant rate-limit and retired integration tables at the RLS layer.
-- The access-request Edge Function uses the service role and is unaffected.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'platform_access_request_limits'
      and policyname = 'deny_client_access'
  ) then
    create policy deny_client_access on public.platform_access_request_limits
      for all to anon, authenticated using (false) with check (false);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'telegram_link_tokens'
      and policyname = 'deny_client_access'
  ) then
    create policy deny_client_access on public.telegram_link_tokens
      for all to anon, authenticated using (false) with check (false);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'telegram_user_links'
      and policyname = 'deny_client_access'
  ) then
    create policy deny_client_access on public.telegram_user_links
      for all to anon, authenticated using (false) with check (false);
  end if;
end
$$;
