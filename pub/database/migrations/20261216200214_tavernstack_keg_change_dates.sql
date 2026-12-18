alter table public.cellar_lines add column if not exists expected_days_on_tap integer not null default 7;
alter table public.cellar_lines drop constraint if exists cellar_lines_expected_days_on_tap_check;
alter table public.cellar_lines add constraint cellar_lines_expected_days_on_tap_check check(expected_days_on_tap between 1 and 90);
alter table public.keg_sessions add column if not exists expected_change_at timestamptz;
create or replace function private.set_keg_expected_change_date()
returns trigger language plpgsql security definer set search_path='' as $function$
declare v_days integer;
begin
 select expected_days_on_tap into v_days from public.cellar_lines where id=new.line_id and company_id=new.company_id and venue_id=new.venue_id;
 new.expected_change_at:=coalesce(new.expected_change_at,new.tapped_at+make_interval(days=>coalesce(v_days,7)));
 return new;
end; $function$;
revoke all on function private.set_keg_expected_change_date() from public,anon,authenticated;
drop trigger if exists keg_expected_change_date on public.keg_sessions;
create trigger keg_expected_change_date before insert on public.keg_sessions for each row execute function private.set_keg_expected_change_date();
create or replace function private.update_keg_line_timing(p_line_id uuid,p_expected_days integer)
returns void language plpgsql security definer set search_path='' as $function$
declare v_line public.cellar_lines%rowtype;v_role text;
begin
 if auth.uid() is null then raise exception 'Sign in to update line settings.'; end if;
 if p_expected_days not between 1 and 90 then raise exception 'Expected days on tap must be between 1 and 90.'; end if;
 select * into v_line from public.cellar_lines where id=p_line_id for update;
 if not found then raise exception 'Cellar line not found.'; end if;
 select role into v_role from public.company_memberships where company_id=v_line.company_id and user_id=auth.uid() and status='active';
 if v_role not in('owner','admin','manager') or not private.can_access_venue(v_line.company_id,v_line.venue_id) then raise exception 'You cannot update this cellar line.'; end if;
 update public.cellar_lines set expected_days_on_tap=p_expected_days where id=p_line_id;
 update public.keg_sessions set expected_change_at=tapped_at+make_interval(days=>p_expected_days) where line_id=p_line_id and status='active';
end; $function$;
create or replace function public.update_keg_line_timing(p_line_id uuid,p_expected_days integer)
returns void language sql security invoker set search_path='' as $function$ select private.update_keg_line_timing(p_line_id,p_expected_days); $function$;
revoke all on function private.update_keg_line_timing(uuid,integer) from public,anon,authenticated;
grant execute on function private.update_keg_line_timing(uuid,integer) to authenticated;
revoke all on function public.update_keg_line_timing(uuid,integer) from public,anon;
grant execute on function public.update_keg_line_timing(uuid,integer) to authenticated;
