-- Phase 1 repeatable RLS/security regression suite.
-- Run after 20261218092300_tavernstack_phase1_security_hardening.sql.
-- Creates its own auth users, companies, venues, notes, codes and storage metadata.
-- The script ends in ROLLBACK so no fixtures or test mutations remain.
-- The catalogue matrix covers every public table x SELECT/INSERT/UPDATE/DELETE
-- for owner, admin, manager A, manager B, staff, another-company staff,
-- no-membership user and anon. Mutation rows report grant/policy coverage;
-- targeted behavioural tests below exercise actual row-level operations.

begin;

create temporary table phase1_results(
 actor text, object_name text, operation text,
 expected text, actual text, passed boolean, evidence text
) on commit drop;

create temporary table phase1_actors(
 actor text primary key, user_id uuid not null unique, email text not null
) on commit drop;

insert into phase1_actors values
 ('owner','f3000000-0000-4000-8000-000000000001','owner@phase1.invalid'),
 ('admin','f3000000-0000-4000-8000-000000000002','admin@phase1.invalid'),
 ('manager_a','f3000000-0000-4000-8000-000000000003','manager-a@phase1.invalid'),
 ('manager_b','f3000000-0000-4000-8000-000000000004','manager-b@phase1.invalid'),
 ('staff','f3000000-0000-4000-8000-000000000005','staff@phase1.invalid'),
 ('other_company_staff','f3000000-0000-4000-8000-000000000006','other-staff@phase1.invalid'),
 ('no_membership','f3000000-0000-4000-8000-000000000007','no-membership@phase1.invalid');

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select user_id,'authenticated','authenticated',email,'',now(),'{}'::jsonb,'{}'::jsonb,now(),now()
from phase1_actors;

insert into public.companies(id,name,created_by) values
 ('f3000000-0000-4000-8000-000000000100','Phase1 Company A','f3000000-0000-4000-8000-000000000001'),
 ('f3000000-0000-4000-8000-000000000200','Phase1 Company B','f3000000-0000-4000-8000-000000000006');

insert into public.company_memberships(company_id,user_id,role,status) values
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-000000000001','owner','active'),
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-000000000002','admin','active'),
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-000000000003','manager','active'),
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-000000000004','manager','active'),
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-000000000005','staff','active'),
 ('f3000000-0000-4000-8000-000000000200','f3000000-0000-4000-8000-000000000006','staff','active');

insert into public.venues(id,company_id,name) values
 ('f3000000-0000-4000-8000-00000000000a','f3000000-0000-4000-8000-000000000100','Phase1 Venue A'),
 ('f3000000-0000-4000-8000-00000000000b','f3000000-0000-4000-8000-000000000100','Phase1 Venue B'),
 ('f3000000-0000-4000-8000-00000000000c','f3000000-0000-4000-8000-000000000200','Phase1 Company B Venue'),
 ('f3000000-0000-4000-8000-00000000000d','f3000000-0000-4000-8000-000000000100','Phase1 Unassigned Venue');

insert into public.venue_memberships(company_id,venue_id,user_id) values
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000a','f3000000-0000-4000-8000-000000000003'),
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000b','f3000000-0000-4000-8000-000000000004'),
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000a','f3000000-0000-4000-8000-000000000005'),
 ('f3000000-0000-4000-8000-000000000200','f3000000-0000-4000-8000-00000000000c','f3000000-0000-4000-8000-000000000006');

insert into public.handover_notes(company_id,venue_id,title,body,created_by) values
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000a','Phase1 A','A note','f3000000-0000-4000-8000-000000000001'),
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000b','Phase1 B','B note','f3000000-0000-4000-8000-000000000001'),
 ('f3000000-0000-4000-8000-000000000200','f3000000-0000-4000-8000-00000000000c','Phase1 B2','B2 note','f3000000-0000-4000-8000-000000000006');

insert into public.company_invitations(company_id,email,role,token_hash,invited_by,expires_at,accepted_at) values
 ('f3000000-0000-4000-8000-000000000100','no-membership@phase1.invalid','staff',encode(sha256(convert_to('P1-EXPIRED-INVITE','UTF8')),'hex'),'f3000000-0000-4000-8000-000000000001',now()-interval '1 day',null),
 ('f3000000-0000-4000-8000-000000000100','no-membership@phase1.invalid','staff',encode(sha256(convert_to('P1-USED-INVITE','UTF8')),'hex'),'f3000000-0000-4000-8000-000000000001',now()+interval '1 day',now());

insert into public.venue_access_codes(company_id,venue_id,token_hash,granted_role,max_uses,uses_count,expires_at,created_by) values
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000a',encode(sha256(convert_to('P1EXPIRED','UTF8')),'hex'),'staff',1,0,now()-interval '1 day','f3000000-0000-4000-8000-000000000001'),
 ('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000a',encode(sha256(convert_to('P1USED','UTF8')),'hex'),'staff',1,1,now()+interval '1 day','f3000000-0000-4000-8000-000000000001');

insert into storage.objects(bucket_id,name,owner_id,metadata) values
 ('tavernstack-documents','f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/a.pdf','f3000000-0000-4000-8000-000000000001','{}'),
 ('tavernstack-documents','f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000b/b.pdf','f3000000-0000-4000-8000-000000000001','{}'),
 ('tavernstack-documents','f3000000-0000-4000-8000-000000000200/f3000000-0000-4000-8000-00000000000c/b2.pdf','f3000000-0000-4000-8000-000000000006','{}'),
 ('tavernstack-delivery-evidence','f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/delivery.jpg','f3000000-0000-4000-8000-000000000001','{}');

grant insert,select on table pg_temp.phase1_results to authenticated,anon;
grant select on table pg_temp.phase1_actors to authenticated,anon;

-- Full 73-table × four-operation catalogue matrix for each authenticated actor.
set local role authenticated;
do $matrix$
declare a record; t record; op text; n bigint; rls_on boolean; grant_on boolean; policy_on boolean; actual text;
begin
 for a in select actor,user_id from pg_temp.phase1_actors loop
  perform set_config('request.jwt.claim.sub',a.user_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a.user_id,'role','authenticated')::text,true);
  for t in select tablename from pg_catalog.pg_tables where schemaname='public' order by tablename loop
   select c.relrowsecurity into rls_on from pg_class c join pg_namespace ns on ns.oid=c.relnamespace
    where ns.nspname='public' and c.relname=t.tablename;
   if has_table_privilege('authenticated',format('public.%I',t.tablename),'SELECT') then
    begin execute format('select count(*) from public.%I',t.tablename) into n;
     actual:='visible_rows='||n::text;
    exception when others then actual:='SELECT_ERROR:'||sqlstate; end;
   else actual:='NO_TABLE_SELECT_GRANT'; end if;
   insert into pg_temp.phase1_results values(a.actor,'public.'||t.tablename,'SELECT',
    'RLS enabled and rows policy-filtered',actual,coalesce(rls_on,false) and actual not like 'SELECT_ERROR:%',
    'actual SELECT under authenticated role');
   foreach op in array array['INSERT','UPDATE','DELETE'] loop
    grant_on:=has_table_privilege('authenticated',format('public.%I',t.tablename),op);
    select exists(select 1 from pg_policies p where p.schemaname='public' and p.tablename=t.tablename
      and p.cmd in (op,'ALL') and ('authenticated'::name=any(p.roles) or 'public'::name=any(p.roles)))
      into policy_on;
    actual:=case when not coalesce(rls_on,false) then 'RLS_DISABLED'
      when not grant_on then 'NO_TABLE_GRANT'
      when policy_on then 'GRANT_AND_POLICY'
      else 'GRANT_BUT_DEFAULT_DENY_NO_POLICY' end;
    insert into pg_temp.phase1_results values(a.actor,'public.'||t.tablename,op,
      'RLS enabled; writes require a matching policy',actual,coalesce(rls_on,false),
      'grant/policy catalogue preflight; see targeted behavioural assertions');
   end loop;
  end loop;
 end loop;
end
$matrix$;

-- Anon matrix: all 73 public tables and all four operations.
set local role anon;
do $anon_matrix$
declare t record; op text; n bigint; rls_on boolean; grant_on boolean; policy_on boolean; actual text;
begin
 for t in select tablename from pg_catalog.pg_tables where schemaname='public' order by tablename loop
  select c.relrowsecurity into rls_on from pg_class c join pg_namespace ns on ns.oid=c.relnamespace
   where ns.nspname='public' and c.relname=t.tablename;
  if has_table_privilege('anon',format('public.%I',t.tablename),'SELECT') then
   begin execute format('select count(*) from public.%I',t.tablename) into n; actual:='visible_rows='||n::text;
   exception when others then actual:='SELECT_ERROR:'||sqlstate; end;
  else actual:='NO_TABLE_SELECT_GRANT'; end if;
  insert into pg_temp.phase1_results values('anon','public.'||t.tablename,'SELECT',
   'RLS enabled and rows policy-filtered',actual,coalesce(rls_on,false) and actual not like 'SELECT_ERROR:%','actual SELECT under anon role');
  foreach op in array array['INSERT','UPDATE','DELETE'] loop
   grant_on:=has_table_privilege('anon',format('public.%I',t.tablename),op);
   select exists(select 1 from pg_policies p where p.schemaname='public' and p.tablename=t.tablename
    and p.cmd in (op,'ALL') and ('anon'::name=any(p.roles) or 'public'::name=any(p.roles))) into policy_on;
   actual:=case when not coalesce(rls_on,false) then 'RLS_DISABLED'
    when not grant_on then 'NO_TABLE_GRANT'
    when policy_on then 'GRANT_AND_POLICY' else 'GRANT_BUT_DEFAULT_DENY_NO_POLICY' end;
   insert into pg_temp.phase1_results values('anon','public.'||t.tablename,op,
    'RLS enabled; writes require a matching policy',actual,coalesce(rls_on,false),'grant/policy catalogue preflight');
  end loop;
 end loop;
end
$anon_matrix$;
reset role;

-- Behavioural venue tests. Use authenticated JWT claims, not frontend checks.
set local role authenticated;
do $venue_tests$
declare n bigint; uid uuid;
begin
 uid:='f3000000-0000-4000-8000-000000000003';
 perform set_config('request.jwt.claim.sub',uid::text,true);
 select count(*) into n from public.venues where id='f3000000-0000-4000-8000-00000000000a';
 insert into pg_temp.phase1_results values('manager_a','public.venues','SELECT','Venue A visible','rows='||n::text,n=1,'assigned venue');
 select count(*) into n from public.venues where id='f3000000-0000-4000-8000-00000000000b';
 insert into pg_temp.phase1_results values('manager_a','public.venues','SELECT','Venue B hidden','rows='||n::text,n=0,'same-company unassigned venue');
 select count(*) into n from public.venues where id='f3000000-0000-4000-8000-00000000000c';
 insert into pg_temp.phase1_results values('manager_a','public.venues','SELECT','Company B hidden','rows='||n::text,n=0,'cross-company venue');
 select count(*) into n from public.companies where id='f3000000-0000-4000-8000-000000000200';
 insert into pg_temp.phase1_results values('manager_a','public.companies','SELECT','Company B hidden','rows='||n::text,n=0,'cross-company company');
 select count(*) into n from public.handover_notes where venue_id='f3000000-0000-4000-8000-00000000000b';
 insert into pg_temp.phase1_results values('manager_a','public.handover_notes','SELECT','Venue B notes hidden','rows='||n::text,n=0,'venue-scoped table');

 begin
  update public.venues set name='P1_DIRECT_SHOULD_FAIL' where id='f3000000-0000-4000-8000-00000000000b';
  insert into pg_temp.phase1_results values('manager_a','public.venues','UPDATE','Direct update denied','SUCCEEDED',false,'direct UPDATE privilege revoked');
 exception when insufficient_privilege then
  insert into pg_temp.phase1_results values('manager_a','public.venues','UPDATE','Direct update denied','DENIED_PRIVILEGE',true,'direct UPDATE privilege revoked');
 end;
 begin
  perform public.save_company_venue('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000b','P1_RPC_SHOULD_FAIL',null,'Europe/London','active');
  insert into pg_temp.phase1_results values('manager_a','public.save_company_venue','UPDATE','RPC update denied','SUCCEEDED',false,'manager not assigned to Venue B');
 exception when others then
  insert into pg_temp.phase1_results values('manager_a','public.save_company_venue','UPDATE','RPC update denied','DENIED:'||sqlstate,true,'manager venue scope');
 end;
 begin
  perform public.save_company_venue('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000a','P1_DEACTIVATE_SHOULD_FAIL',null,'Europe/London','inactive');
  insert into pg_temp.phase1_results values('manager_a','public.save_company_venue','UPDATE','Deactivation denied','SUCCEEDED',false,'owner/admin-only deactivation');
 exception when others then
  insert into pg_temp.phase1_results values('manager_a','public.save_company_venue','UPDATE','Deactivation denied','DENIED:'||sqlstate,true,'owner/admin-only deactivation');
 end;

 -- Owner and admin must retain company-wide RPC updates.
 perform set_config('request.jwt.claim.sub','f3000000-0000-4000-8000-000000000001',true);
 perform public.save_company_venue('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000b','P1_OWNER_UPDATED',null,'Europe/London','active');
 insert into pg_temp.phase1_results values('owner','public.save_company_venue','UPDATE','Owner update allowed','SUCCEEDED',true,'company-wide role');
 perform set_config('request.jwt.claim.sub','f3000000-0000-4000-8000-000000000002',true);
 perform public.save_company_venue('f3000000-0000-4000-8000-000000000100','f3000000-0000-4000-8000-00000000000b','P1_ADMIN_UPDATED',null,'Europe/London','active');
 insert into pg_temp.phase1_results values('admin','public.save_company_venue','UPDATE','Admin update allowed','SUCCEEDED',true,'company-wide role');
end
$venue_tests$;
reset role;

-- Storage CRUD tests against storage.objects RLS. This verifies metadata policies,
-- not transfer of binary file bytes through the Storage HTTP API.
set local role authenticated;
do $storage_tests$
declare n bigint; uid uuid; affected bigint;
begin
 uid:='f3000000-0000-4000-8000-000000000003';
 perform set_config('request.jwt.claim.sub',uid::text,true);
 select count(*) into n from storage.objects where bucket_id='tavernstack-documents'
  and name='f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/a.pdf';
 insert into pg_temp.phase1_results values('manager_a','storage.tavernstack-documents','SELECT','Own venue readable','rows='||n::text,n=1,'documents SELECT policy');
 select count(*) into n from storage.objects where bucket_id='tavernstack-documents'
  and name='f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000b/b.pdf';
 insert into pg_temp.phase1_results values('manager_a','storage.tavernstack-documents','SELECT','Other venue hidden','rows='||n::text,n=0,'documents SELECT policy');

 begin
  insert into storage.objects(bucket_id,name,owner_id,metadata) values('tavernstack-documents',
   'f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/upload.pdf',uid::text,'{}');
  insert into pg_temp.phase1_results values('manager_a','storage.tavernstack-documents','INSERT','Own venue upload allowed','INSERTED',true,'documents INSERT policy');
 exception when others then
  insert into pg_temp.phase1_results values('manager_a','storage.tavernstack-documents','INSERT','Own venue upload allowed','DENIED:'||sqlstate,false,'documents INSERT policy');
 end;
 update storage.objects set metadata='{"overwrite":true}'::jsonb
  where bucket_id='tavernstack-documents'
   and name='f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/upload.pdf';
 get diagnostics affected=row_count;
 insert into pg_temp.phase1_results values('manager_a','storage.tavernstack-documents','UPDATE','Own venue overwrite allowed','rows='||affected::text,affected=1,'documents UPDATE policy');

 uid:='f3000000-0000-4000-8000-000000000004';
 perform set_config('request.jwt.claim.sub',uid::text,true);
 select count(*) into n from storage.objects where bucket_id='tavernstack-documents'
  and name='f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/a.pdf';
 insert into pg_temp.phase1_results values('manager_b','storage.tavernstack-documents','SELECT','Venue A hidden','rows='||n::text,n=0,'cross-venue read');
 begin
  insert into storage.objects(bucket_id,name,owner_id,metadata) values('tavernstack-documents',
   'f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/manager-b.pdf',uid::text,'{}');
  insert into pg_temp.phase1_results values('manager_b','storage.tavernstack-documents','INSERT','Cross-venue upload denied','INSERTED',false,'cross-venue write');
 exception when others then
  insert into pg_temp.phase1_results values('manager_b','storage.tavernstack-documents','INSERT','Cross-venue upload denied','DENIED:'||sqlstate,true,'cross-venue write');
 end;
 update storage.objects set metadata='{"overwrite":true}'::jsonb where bucket_id='tavernstack-documents'
  and name='f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/a.pdf';
 get diagnostics affected=row_count;
 insert into pg_temp.phase1_results values('manager_b','storage.tavernstack-documents','UPDATE','Cross-venue overwrite denied','rows='||affected::text,affected=0,'cross-venue update');
 -- Storage protects direct SQL DELETE with storage.protect_delete(); test the
 -- DELETE policy definition here. End-to-end delete requires the Storage API.
 select count(*) into n from pg_policies
  where schemaname='storage' and tablename='objects'
   and policyname='tavernstack_documents_delete' and coalesce(qual,'') ilike '%can_access_venue%';
 insert into pg_temp.phase1_results values('manager_b','storage.tavernstack-documents','DELETE',
  'Venue-scoped DELETE policy exists','matching_policies='||n::text,n=1,
  'policy metadata; Storage API DELETE not executable from SQL Editor');

 uid:='f3000000-0000-4000-8000-000000000006';
 perform set_config('request.jwt.claim.sub',uid::text,true);
 select count(*) into n from storage.objects where bucket_id='tavernstack-documents'
  and name like 'f3000000-0000-4000-8000-000000000100/%';
 insert into pg_temp.phase1_results values('other_company_staff','storage.tavernstack-documents','SELECT','Company A hidden','rows='||n::text,n=0,'cross-company storage read');
 begin
  insert into storage.objects(bucket_id,name,owner_id,metadata) values('tavernstack-documents',
   'f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/other-company.pdf',uid::text,'{}');
  insert into pg_temp.phase1_results values('other_company_staff','storage.tavernstack-documents','INSERT','Cross-company upload denied','INSERTED',false,'cross-company storage write');
 exception when others then
  insert into pg_temp.phase1_results values('other_company_staff','storage.tavernstack-documents','INSERT','Cross-company upload denied','DENIED:'||sqlstate,true,'cross-company storage write');
 end;
 update storage.objects set metadata='{"other_company":true}'::jsonb
  where bucket_id='tavernstack-documents'
   and name='f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/a.pdf';
 get diagnostics affected=row_count;
 insert into pg_temp.phase1_results values('other_company_staff','storage.tavernstack-documents','UPDATE','Cross-company overwrite denied','rows='||affected::text,affected=0,'cross-company storage write');
 select count(*) into n from pg_policies
  where schemaname='storage' and tablename='objects'
   and policyname='tavernstack_documents_delete' and coalesce(qual,'') ilike '%can_access_venue%';
 insert into pg_temp.phase1_results values('other_company_staff','storage.tavernstack-documents','DELETE',
  'Venue-scoped DELETE policy exists','matching_policies='||n::text,n=1,
  'policy metadata; Storage API DELETE not executable from SQL Editor');

 -- Existing delivery-evidence bucket: test its venue-scoped read and upload policies.
 uid:='f3000000-0000-4000-8000-000000000003';
 perform set_config('request.jwt.claim.sub',uid::text,true);
 select count(*) into n from storage.objects where bucket_id='tavernstack-delivery-evidence'
  and name='f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/delivery.jpg';
 insert into pg_temp.phase1_results values('manager_a','storage.tavernstack-delivery-evidence','SELECT','Own venue evidence readable','rows='||n::text,n=1,'existing delivery evidence SELECT policy');
 begin
  insert into storage.objects(bucket_id,name,owner_id,metadata) values('tavernstack-delivery-evidence',
   'f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/new-delivery.jpg',uid::text,'{}');
  insert into pg_temp.phase1_results values('manager_a','storage.tavernstack-delivery-evidence','INSERT','Own venue evidence upload allowed','INSERTED',true,'existing delivery evidence INSERT policy');
 exception when others then
  insert into pg_temp.phase1_results values('manager_a','storage.tavernstack-delivery-evidence','INSERT','Own venue evidence upload allowed','DENIED:'||sqlstate,false,'existing delivery evidence INSERT policy');
 end;

 uid:='f3000000-0000-4000-8000-000000000004';
 perform set_config('request.jwt.claim.sub',uid::text,true);
 select count(*) into n from storage.objects where bucket_id='tavernstack-delivery-evidence'
  and name='f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/delivery.jpg';
 insert into pg_temp.phase1_results values('manager_b','storage.tavernstack-delivery-evidence','SELECT','Other venue evidence hidden','rows='||n::text,n=0,'existing delivery evidence SELECT policy');
 begin
  insert into storage.objects(bucket_id,name,owner_id,metadata) values('tavernstack-delivery-evidence',
   'f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/manager-b.jpg',uid::text,'{}');
  insert into pg_temp.phase1_results values('manager_b','storage.tavernstack-delivery-evidence','INSERT','Cross-venue evidence upload denied','INSERTED',false,'existing delivery evidence INSERT policy');
 exception when others then
  insert into pg_temp.phase1_results values('manager_b','storage.tavernstack-delivery-evidence','INSERT','Cross-venue evidence upload denied','DENIED:'||sqlstate,true,'existing delivery evidence INSERT policy');
 end;
 update storage.objects set metadata='{"overwrite":true}'::jsonb where bucket_id='tavernstack-delivery-evidence'
  and name='f3000000-0000-4000-8000-000000000100/f3000000-0000-4000-8000-00000000000a/delivery.jpg';
 get diagnostics affected=row_count;
 insert into pg_temp.phase1_results values('manager_b','storage.tavernstack-delivery-evidence','UPDATE','Cross-venue overwrite denied','rows='||affected::text,affected=0,'no update policy on evidence bucket');
 select count(*) into n from pg_policies where schemaname='storage' and tablename='objects'
  and cmd='DELETE' and coalesce(qual,'') ilike '%tavernstack-delivery-evidence%';
 insert into pg_temp.phase1_results values('manager_b','storage.tavernstack-delivery-evidence','DELETE','No evidence DELETE policy','matching_policies='||n::text,n=0,'Storage API DELETE still requires API-level test');
end
$storage_tests$;
reset role;

-- Invalid, expired and reused invitation/code paths.
set local role authenticated;
do $token_tests$
begin
 perform set_config('request.jwt.claim.sub','f3000000-0000-4000-8000-000000000007',true);
 begin
  perform public.accept_company_invitation(repeat('0',64));
  insert into pg_temp.phase1_results values('no_membership','company_invitations','EXECUTE','Invalid rejected','ACCEPTED',false,'invalid token');
 exception when others then
  insert into pg_temp.phase1_results values('no_membership','company_invitations','EXECUTE','Invalid rejected','REJECTED:'||sqlstate,true,'invalid token');
 end;
 begin
  perform public.accept_company_invitation(encode(sha256(convert_to('P1-EXPIRED-INVITE','UTF8')),'hex'));
  insert into pg_temp.phase1_results values('no_membership','company_invitations','EXECUTE','Expired rejected','ACCEPTED',false,'expired token');
 exception when others then
  insert into pg_temp.phase1_results values('no_membership','company_invitations','EXECUTE','Expired rejected','REJECTED:'||sqlstate,true,'expired token');
 end;
 begin
  perform public.accept_company_invitation(encode(sha256(convert_to('P1-USED-INVITE','UTF8')),'hex'));
  insert into pg_temp.phase1_results values('no_membership','company_invitations','EXECUTE','Reused rejected','ACCEPTED',false,'accepted invitation');
 exception when others then
  insert into pg_temp.phase1_results values('no_membership','company_invitations','EXECUTE','Reused rejected','REJECTED:'||sqlstate,true,'accepted invitation');
 end;
 begin
  perform public.accept_venue_access_code('P1INVALIDCODE');
  insert into pg_temp.phase1_results values('no_membership','venue_access_codes','EXECUTE','Invalid rejected','ACCEPTED',false,'invalid code');
 exception when others then
  insert into pg_temp.phase1_results values('no_membership','venue_access_codes','EXECUTE','Invalid rejected','REJECTED:'||sqlstate,true,'invalid code');
 end;
 begin
  perform public.accept_venue_access_code('P1EXPIRED');
  insert into pg_temp.phase1_results values('no_membership','venue_access_codes','EXECUTE','Expired rejected','ACCEPTED',false,'expired code');
 exception when others then
  insert into pg_temp.phase1_results values('no_membership','venue_access_codes','EXECUTE','Expired rejected','REJECTED:'||sqlstate,true,'expired code');
 end;
 begin
  perform public.accept_venue_access_code('P1USED');
  insert into pg_temp.phase1_results values('no_membership','venue_access_codes','EXECUTE','Reused/exhausted rejected','ACCEPTED',false,'uses_count=max_uses');
 exception when others then
  insert into pg_temp.phase1_results values('no_membership','venue_access_codes','EXECUTE','Reused/exhausted rejected','REJECTED:'||sqlstate,true,'uses_count=max_uses');
 end;
end
$token_tests$;
reset role;

-- Privileged reassignment must still fail at the trigger.
do $immutable$
begin
 begin
  update public.venues set company_id='f3000000-0000-4000-8000-000000000200'
  where id='f3000000-0000-4000-8000-00000000000d';
  insert into pg_temp.phase1_results values('postgres','public.venues','UPDATE company_id','Immutable','SUCCEEDED',false,'trigger guard');
 exception when check_violation then
  insert into pg_temp.phase1_results values('postgres','public.venues','UPDATE company_id','Immutable','REJECTED:23514',true,'trigger guard');
 end;
end
$immutable$;

-- Result summary and any failing assertions. Replace with SELECT * to display the full matrix.
select actor,operation,count(*) as checks,
       count(*) filter(where passed) as passed,
       count(*) filter(where not passed) as failed
from pg_temp.phase1_results
group by actor,operation
order by actor,operation;

select actor,object_name,operation,expected,actual,evidence
from pg_temp.phase1_results
where not passed
order by actor,object_name,operation;

rollback;
