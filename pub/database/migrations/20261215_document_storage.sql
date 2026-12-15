insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('tavernstack-documents','tavernstack-documents',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists tavernstack_documents_read on storage.objects;
create policy tavernstack_documents_read on storage.objects for select to authenticated using(
 bucket_id='tavernstack-documents' and exists(
  select 1 from public.venue_documents d
  where d.storage_path=name and private.is_member(d.workspace_id)
   and (d.visibility='staff' or private.has_role(d.workspace_id,array['owner','admin','manager']))
 )
);
drop policy if exists tavernstack_documents_upload on storage.objects;
create policy tavernstack_documents_upload on storage.objects for insert to authenticated with check(
 bucket_id='tavernstack-documents' and private.has_role((storage.foldername(name))[1]::uuid,array['owner','admin','manager'])
);
drop policy if exists tavernstack_documents_update on storage.objects;
create policy tavernstack_documents_update on storage.objects for update to authenticated using(
 bucket_id='tavernstack-documents' and private.has_role((storage.foldername(name))[1]::uuid,array['owner','admin','manager'])
) with check(
 bucket_id='tavernstack-documents' and private.has_role((storage.foldername(name))[1]::uuid,array['owner','admin','manager'])
);
drop policy if exists tavernstack_documents_delete on storage.objects;
create policy tavernstack_documents_delete on storage.objects for delete to authenticated using(
 bucket_id='tavernstack-documents' and private.has_role((storage.foldername(name))[1]::uuid,array['owner','admin','manager'])
);