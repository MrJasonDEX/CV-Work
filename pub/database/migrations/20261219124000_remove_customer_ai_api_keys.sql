create or replace function public.delete_workspace_ai_key(p_workspace_id uuid,p_provider text)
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
revoke all on function public.delete_workspace_ai_key(uuid,text) from public,anon;
grant execute on function public.delete_workspace_ai_key(uuid,text) to authenticated;