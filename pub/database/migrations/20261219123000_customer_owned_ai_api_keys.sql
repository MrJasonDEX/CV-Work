-- Customer-supplied AI API keys are stored in Supabase Vault, never in browser-visible columns.
create table if not exists public.workspace_ai_credentials (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null check (provider in ('openai','gemini')),
  vault_secret_id uuid not null, key_hint text not null,
  updated_by uuid references auth.users(id), updated_at timestamptz not null default now(),
  primary key(workspace_id,provider)
);
alter table public.workspace_ai_credentials enable row level security;
drop policy if exists "Workspace managers can view AI credential metadata" on public.workspace_ai_credentials;
create policy "Workspace managers can view AI credential metadata" on public.workspace_ai_credentials
for select to authenticated using (exists (
  select 1 from public.workspace_members wm where wm.workspace_id=workspace_ai_credentials.workspace_id
  and wm.user_id=(select auth.uid()) and wm.status='active' and wm.role in ('owner','admin','manager')
));
grant select (workspace_id,provider,key_hint,updated_at) on public.workspace_ai_credentials to authenticated;

create or replace function public.set_workspace_ai_key(p_workspace_id uuid,p_provider text,p_api_key text)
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
revoke all on function public.set_workspace_ai_key(uuid,text,text) from public,anon;
grant execute on function public.set_workspace_ai_key(uuid,text,text) to authenticated;

create or replace function public.get_workspace_ai_credential(p_workspace_id uuid,p_provider text)
returns text language sql security definer set search_path=''
as $$ select ds.decrypted_secret from public.workspace_ai_credentials c join vault.decrypted_secrets ds on ds.id=c.vault_secret_id where c.workspace_id=p_workspace_id and c.provider=p_provider limit 1 $$;
revoke all on function public.get_workspace_ai_credential(uuid,text) from public,anon,authenticated;
grant execute on function public.get_workspace_ai_credential(uuid,text) to service_role;
