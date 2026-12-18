-- Read-only Phase 1 catalog inventory. Run in Supabase SQL Editor.
select jsonb_agg(jsonb_build_object('schema',table_schema,'table',table_name,'column',column_name,'type',data_type,'nullable',is_nullable,'default',column_default) order by table_schema,table_name,ordinal_position) as columns
from information_schema.columns where table_schema in ('public','storage');

select coalesce(jsonb_agg(jsonb_build_object('schema',schemaname,'table',tablename,'name',policyname,'command',cmd,'roles',roles,'using',qual,'check',with_check) order by schemaname,tablename,policyname),'[]'::jsonb) as policies
from pg_policies where schemaname in ('public','storage');

select coalesce(jsonb_agg(jsonb_build_object('schema',schemaname,'table',tablename,'name',indexname,'definition',indexdef) order by schemaname,tablename,indexname),'[]'::jsonb) as indexes
from pg_indexes where schemaname in ('public','storage');

select coalesce(jsonb_agg(jsonb_build_object('schema',n.nspname,'signature',p.oid::regprocedure::text,'security_definer',p.prosecdef,'config',p.proconfig,'definition',pg_get_functiondef(p.oid)) order by n.nspname,p.proname),'[]'::jsonb) as functions
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where p.prokind='f' and n.nspname in ('public','private');

select coalesce(jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,'name',t.tgname,'definition',pg_get_triggerdef(t.oid)) order by n.nspname,c.relname,t.tgname),'[]'::jsonb) as triggers
from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
where not t.tgisinternal and n.nspname in ('public','storage');

select coalesce(jsonb_agg(jsonb_build_object('schema',table_schema,'table',table_name,'grantee',grantee,'privilege',privilege_type) order by table_schema,table_name,grantee,privilege_type),'[]'::jsonb) as grants
from information_schema.role_table_grants where table_schema in ('public','storage');

select version,name from supabase_migrations.schema_migrations order by version;
