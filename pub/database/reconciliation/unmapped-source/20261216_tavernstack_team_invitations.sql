-- TavernStack team access: coworker profile visibility and invitation acceptance.
create policy "Company members can view colleague profiles"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or exists (
    select 1
    from public.company_memberships mine
    join public.company_memberships colleague
      on colleague.company_id = mine.company_id
    where mine.user_id = (select auth.uid())
      and mine.status = 'active'
      and colleague.user_id = profiles.id
      and colleague.status = 'active'
  )
);

create index if not exists company_invitations_email_idx
on public.company_invitations (lower(email), expires_at)
where accepted_at is null;

create or replace function public.accept_company_invitation(p_token_hash text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_invitation public.company_invitations%rowtype;
begin
  if v_user_id is null then raise exception 'Sign in before accepting a workspace invitation.'; end if;
  if p_token_hash is null or length(p_token_hash) < 40 or length(p_token_hash) > 128 then raise exception 'This invitation link is invalid.'; end if;
  select lower(u.email) into v_email from auth.users u where u.id=v_user_id;
  select * into v_invitation from public.company_invitations ci where ci.token_hash=p_token_hash for update;
  if not found then raise exception 'This invitation link is invalid or has expired.'; end if;
  if v_invitation.accepted_at is not null or v_invitation.expires_at <= now() then raise exception 'This invitation has already been used or has expired.'; end if;
  if lower(v_invitation.email) <> coalesce(v_email,'') then raise exception 'Sign in with the email address this invitation was sent to.'; end if;
  if exists (
    select 1 from public.company_memberships cm
    where cm.company_id=v_invitation.company_id and cm.user_id=v_user_id
  ) then raise exception 'You already have a membership record for this company. Ask a company administrator to review your access.'; end if;
  insert into public.company_memberships(company_id,user_id,role,status)
  values(v_invitation.company_id,v_user_id,v_invitation.role,'active');
  update public.company_invitations set accepted_at=now() where id=v_invitation.id;
  return v_invitation.company_id;
end;
$$;
revoke all on function public.accept_company_invitation(text) from public, anon;
grant execute on function public.accept_company_invitation(text) to authenticated;
