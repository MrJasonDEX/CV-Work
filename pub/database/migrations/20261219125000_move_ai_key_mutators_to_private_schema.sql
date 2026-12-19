-- Keep privileged Vault mutation helpers in the non-exposed private schema.
create or replace function private.set_workspace_ai_key(p_workspace_id uuid,p_provider text,p_api_key text)
returns table(provider text,key_hint text,updated_at timestamptz)
language plpgsql security definer set search_path=''
as $$
declare v_user_id uuid:=auth.uid(); v_old_secret uuid; v_new_secret uuid;
begin
 if v_user_id is null then raise exception 'Authentication required'; end if;
 if p_provider not in ('openai','gemini') then raise exception 'Unsupported AI provider'; end if;
 if p_api_key is null or length(trim(p_api_key))<20 or length(p_api_key)>500 then raise exception 'Enter a valid API key'; end if;
 if not exists(select 1 from public.workspace_members wm where wm.workspace_id=p_workspace_id and wm.user_id=v_user_id and wm.status='active' and wm.role in ('owner','admin')) then raise exception 'Only a workspace owner or admin can manage AI keys'; end if;
 if p_provider='openai' and p_api_key !~ '^sk-' then raise exception 'That does not look like an OpenAI API key'; end if;
 if p_provider='gemini' and p_api_key !~ '^AIza' then raise exception 'That does not look like a Gemini API key'; end if;
 select c.vault_secret_id into v_old_secret from public.workspace_ai_credentials c where c.workspace_id=p_workspace_id and c.provider=p_provider;
 v_new_secret:=vault.create_secret(p_api_key,'tavernstack_'||p_workspace_id::text||'_'||p_provider||'_'||gen_random_uuid()::text,'Customer-owned TavernStack AI key for workspace '||p_workspace_id::text);
 insert into public.workspace_ai_credentials(workspace_id,provider,vault_secret_id,key_hint,updated_by,updated_at)
 values(p_workspace_id,p_provider,v_new_secret,right(p_api_key,4),v_user_id,now())
 on conflict(workspace_id,provider) do update set vault_secret_id=excluded.vault_secret_id,key_hint=excluded.key_hint,updated_by=excluded.updated_by,updated_at=now();
 if v_old_secret is not null then delete from vault.secrets where id=v_old_secret; end if;
 return query select p_provider,right(p_api_key,4),now();
end;$$;
create or replace function private.delete_workspace_ai_key(p_workspace_id uuid,p_provider text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_user_id uuid:=auth.uid(); v_secret_id uuid;
begin
 if v_user_id is null then raise exception 'Authentication required'; end if;
 if p_provider not in ('openai','gemini') then raise exception 'Unsupported AI provider'; end if;
 if not exists(select 1 from public.workspace_members wm where wm.workspace_id=p_workspace_id and wm.user_id=v_user_id and wm.status='active' and wm.role in ('owner','admin')) then raise exception 'Only a workspace owner or admin can manage AI keys'; end if;
 select vault_secret_id into v_secret_id from public.workspace_ai_credentials where workspace_id=p_workspace_id and provider=p_provider;
 delete from public.workspace_ai_credentials where workspace_id=p_workspace_id and provider=p_provider;
 if v_secret_id is not null then delete from vault.secrets where id=v_secret_id; end if;
 return true;
end;$$;
grant usage on schema private to authenticated;
grant execute on function private.set_workspace_ai_key(uuid,text,text) to authenticated;
grant execute on function private.delete_workspace_ai_key(uuid,text) to authenticated;
create or replace function public.set_workspace_ai_key(p_workspace_id uuid,p_provider text,p_api_key text)
returns table(provider text,key_hint text,updated_at timestamptz)
language sql security invoker set search_path='' as $$ select * from private.set_workspace_ai_key(p_workspace_id,p_provider,p_api_key) $$;
create or replace function public.delete_workspace_ai_key(p_workspace_id uuid,p_provider text)
returns boolean language sql security invoker set search_path='' as $$ select private.delete_workspace_ai_key(p_workspace_id,p_provider) $$;
revoke all on function public.set_workspace_ai_key(uuid,text,text) from public,anon;
grant execute on function public.set_workspace_ai_key(uuid,text,text) to authenticated;
revoke all on function public.delete_workspace_ai_key(uuid,text) from public,anon;
grant execute on function public.delete_workspace_ai_key(uuid,text) to authenticated;