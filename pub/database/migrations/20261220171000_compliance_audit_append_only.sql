-- Compliance checks are an append-only audit log; corrections are new records.
create or replace function private.prevent_compliance_check_edits()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  raise exception 'Compliance records are append-only. Add a new check to correct or supersede an earlier record.';
end;
$$;

drop trigger if exists trg_prevent_compliance_check_edits on public.compliance_checks;
create trigger trg_prevent_compliance_check_edits
before update or delete on public.compliance_checks
for each row execute function private.prevent_compliance_check_edits();
