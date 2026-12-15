CREATE OR REPLACE FUNCTION public.handle_new_bar_stock_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_workspace_id uuid;
BEGIN
  IF coalesce(NEW.raw_user_meta_data ->> 'bar_stock_invite','false')='true' THEN
    RETURN NEW;
  END IF;
  SELECT w.id INTO v_workspace_id FROM public.workspaces w
  WHERE w.name='Bar Stock AI' ORDER BY w.created_at LIMIT 1;
  IF v_workspace_id IS NOT NULL THEN
    INSERT INTO public.access_requests(workspace_id,user_id,email,status)
    VALUES(v_workspace_id,NEW.id,coalesce(NEW.email,''),'pending')
    ON CONFLICT(workspace_id,user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.handle_new_bar_stock_user() FROM PUBLIC,anon,authenticated;
