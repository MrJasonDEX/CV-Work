-- Ensure each venue receives default recipe costing settings on first recipe creation.
create or replace function private.ensure_recipe_settings()
returns trigger language plpgsql security definer set search_path='' as $function$
begin
 insert into public.recipe_settings(company_id,venue_id)
 values(new.company_id,new.venue_id)
 on conflict(company_id,venue_id) do nothing;
 return new;
end; $function$;
revoke all on function private.ensure_recipe_settings() from public,anon,authenticated;
drop trigger if exists recipe_default_settings on public.recipes;
create trigger recipe_default_settings after insert on public.recipes
 for each row execute function private.ensure_recipe_settings();
