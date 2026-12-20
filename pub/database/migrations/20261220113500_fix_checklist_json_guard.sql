create or replace function private.guard_checklist_run()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_template public.checklist_templates%rowtype; v_index integer;
begin
  if tg_op='INSERT' then
    if auth.uid() is null or not private.is_workspace_member(new.workspace_id) then raise exception 'not_authorized' using errcode='42501'; end if;
    if new.template_id is null then raise exception 'checklist_template_required'; end if;
    select * into v_template from public.checklist_templates where id=new.template_id and workspace_id=new.workspace_id and is_active=true;
    if not found then raise exception 'active_checklist_template_not_found'; end if;
    if jsonb_typeof(v_template.items)<>'array' or jsonb_array_length(v_template.items)=0 then raise exception 'checklist_template_has_no_items'; end if;
    if exists(select 1 from jsonb_array_elements(v_template.items) e where jsonb_typeof(e)<>'object') then raise exception 'checklist_template_items_must_be_objects'; end if;
    new.template_name:=v_template.name;
    select jsonb_agg(e || jsonb_build_object('done',false) order by ord) into new.items
    from jsonb_array_elements(v_template.items) with ordinality as x(e,ord);
    new.status:='in_progress';new.completed_by:=null;new.completed_at:=null;
    return new;
  end if;
  if new.workspace_id is distinct from old.workspace_id or new.template_id is distinct from old.template_id
     or new.template_name is distinct from old.template_name or new.started_at is distinct from old.started_at then
    raise exception 'checklist_run_identity_is_immutable';
  end if;
  if old.status in ('completed','cancelled') then raise exception 'closed_checklist_run_is_immutable'; end if;
  if new.status not in ('in_progress','completed','cancelled') then raise exception 'invalid_checklist_status'; end if;
  if jsonb_typeof(new.items)<>'array' or jsonb_array_length(new.items)<>jsonb_array_length(old.items) then
    raise exception 'checklist_items_cannot_be_added_or_removed';
  end if;
  for v_index in 0..jsonb_array_length(old.items)-1 loop
    if ((old.items -> v_index) - 'done') is distinct from ((new.items -> v_index) - 'done') then
      raise exception 'checklist_item_labels_are_immutable';
    end if;
    if jsonb_typeof(new.items -> v_index -> 'done')<>'boolean' then raise exception 'checklist_item_completion_must_be_boolean'; end if;
  end loop;
  if new.status='completed' then
    if exists(select 1 from jsonb_array_elements(new.items) e where coalesce((e->>'done')::boolean,false)=false) then raise exception 'complete_every_checklist_item_first'; end if;
    new.completed_by:=auth.uid();new.completed_at:=clock_timestamp();
  elsif new.status='cancelled' then
    if not private.has_workspace_role(new.workspace_id,array['owner','admin','manager']::text[]) then raise exception 'only_managers_can_cancel_checklists' using errcode='42501'; end if;
    new.completed_by:=null;new.completed_at:=null;
  else
    if new.completed_by is distinct from old.completed_by or new.completed_at is distinct from old.completed_at then raise exception 'checklist_completion_metadata_is_managed'; end if;
  end if;
  return new;
end;
$$;