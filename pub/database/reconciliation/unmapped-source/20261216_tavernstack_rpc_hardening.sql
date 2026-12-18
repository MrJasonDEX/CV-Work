-- Keep privileged RPC implementations in the non-exposed private schema.
alter function public.create_company_with_venue(text,text,text) set schema private;
alter function public.accept_company_invitation(text) set schema private;
alter function public.set_company_member_role(uuid,uuid,text) set schema private;
alter function public.set_company_member_status(uuid,uuid,text) set schema private;

revoke all on function private.create_company_with_venue(text,text,text) from public,anon,authenticated;
revoke all on function private.accept_company_invitation(text) from public,anon,authenticated;
revoke all on function private.set_company_member_role(uuid,uuid,text) from public,anon,authenticated;
revoke all on function private.set_company_member_status(uuid,uuid,text) from public,anon,authenticated;
grant execute on function private.create_company_with_venue(text,text,text) to authenticated;
grant execute on function private.accept_company_invitation(text) to authenticated;
grant execute on function private.set_company_member_role(uuid,uuid,text) to authenticated;
grant execute on function private.set_company_member_status(uuid,uuid,text) to authenticated;

create function public.create_company_with_venue(p_company_name text,p_venue_name text,p_address text default null)
returns table(company_id uuid,venue_id uuid)
language sql
security invoker
set search_path=''
as $$ select * from private.create_company_with_venue(p_company_name,p_venue_name,p_address); $$;

create function public.accept_company_invitation(p_token_hash text)
returns uuid
language sql
security invoker
set search_path=''
as $$ select private.accept_company_invitation(p_token_hash); $$;

create function public.set_company_member_role(p_company_id uuid,p_member_user_id uuid,p_new_role text)
returns void
language sql
security invoker
set search_path=''
as $$ select private.set_company_member_role(p_company_id,p_member_user_id,p_new_role); $$;

create function public.set_company_member_status(p_company_id uuid,p_member_user_id uuid,p_new_status text)
returns void
language sql
security invoker
set search_path=''
as $$ select private.set_company_member_status(p_company_id,p_member_user_id,p_new_status); $$;

revoke all on function public.create_company_with_venue(text,text,text) from public,anon;
revoke all on function public.accept_company_invitation(text) from public,anon;
revoke all on function public.set_company_member_role(uuid,uuid,text) from public,anon;
revoke all on function public.set_company_member_status(uuid,uuid,text) from public,anon;
grant execute on function public.create_company_with_venue(text,text,text) to authenticated;
grant execute on function public.accept_company_invitation(text) to authenticated;
grant execute on function public.set_company_member_role(uuid,uuid,text) to authenticated;
grant execute on function public.set_company_member_status(uuid,uuid,text) to authenticated;
