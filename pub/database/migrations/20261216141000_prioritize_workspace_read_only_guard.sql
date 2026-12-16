do $$
declare r record;
begin
 for r in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind='r'
 and exists(select 1 from information_schema.columns col where col.table_schema='public' and col.table_name=c.relname and col.column_name='workspace_id')
 and c.relname not in ('subscription_accounts','audit_log')
 loop
  execute format('drop trigger if exists ts_workspace_subscription_guard on public.%I',r.relname);
  execute format('drop trigger if exists aaa_workspace_subscription_guard on public.%I',r.relname);
  execute format('create trigger aaa_workspace_subscription_guard before insert or update or delete on public.%I for each row execute function private.enforce_workspace_subscription_write()',r.relname);
 end loop;
 if to_regclass('public.workspaces') is not null then
  execute 'drop trigger if exists ts_workspace_subscription_guard on public.workspaces';
  execute 'drop trigger if exists aaa_workspace_subscription_guard on public.workspaces';
  execute 'create trigger aaa_workspace_subscription_guard before update or delete on public.workspaces for each row execute function private.enforce_workspace_subscription_write()';
 end if;
end;
$$;