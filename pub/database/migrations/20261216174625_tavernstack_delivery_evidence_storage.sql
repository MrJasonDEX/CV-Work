-- Private evidence images attached to confirmed purchase receipts.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('tavernstack-delivery-evidence','tavernstack-delivery-evidence',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Venue managers upload delivery evidence" on storage.objects;
create policy "Venue managers upload delivery evidence" on storage.objects for insert to authenticated
with check(bucket_id='tavernstack-delivery-evidence'
 and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
 and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
 and private.has_company_role(((storage.foldername(name))[1])::uuid,array['owner','admin','manager'])
 and private.can_access_venue(((storage.foldername(name))[1])::uuid,((storage.foldername(name))[2])::uuid));
drop policy if exists "Venue managers read delivery evidence" on storage.objects;
create policy "Venue managers read delivery evidence" on storage.objects for select to authenticated
using(bucket_id='tavernstack-delivery-evidence'
 and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
 and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
 and private.has_company_role(((storage.foldername(name))[1])::uuid,array['owner','admin','manager'])
 and private.can_access_venue(((storage.foldername(name))[1])::uuid,((storage.foldername(name))[2])::uuid));
