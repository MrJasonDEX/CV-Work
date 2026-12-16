create or replace function private.sync_subscription_lifecycle_status()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if TG_OP='INSERT' then
  if NEW.lifecycle_status is null then NEW.lifecycle_status:=case when NEW.status='past_due' then 'paused' else NEW.status end; end if;
 elsif NEW.lifecycle_status is distinct from OLD.lifecycle_status then
  NEW.status:=case when NEW.lifecycle_status='paused' then 'past_due' else NEW.lifecycle_status end;
 elsif NEW.status is distinct from OLD.status then
  NEW.lifecycle_status:=case when NEW.status='past_due' then 'paused' else NEW.status end;
 end if;
 return NEW;
end;
$$;