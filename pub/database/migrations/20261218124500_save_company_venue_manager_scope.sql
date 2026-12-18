-- Minimal Phase 1 venue-scope fix. Function only; no policy, trigger,
-- grants, revokes, or storage changes.
CREATE OR REPLACE FUNCTION private.save_company_venue(
  p_company_id uuid, p_venue_id uuid, p_name text, p_address text,
  p_timezone text, p_status text DEFAULT 'active'
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE v_role text; v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to manage venues.'; END IF;
  SELECT role INTO v_role FROM public.company_memberships
  WHERE company_id=p_company_id AND user_id=auth.uid() AND status='active';
  IF coalesce(v_role,'') NOT IN ('owner','admin','manager') THEN
    RAISE EXCEPTION 'You do not have permission to manage venues.';
  END IF;
  IF v_role='manager' AND p_venue_id IS NOT NULL
     AND NOT private.can_access_venue(p_company_id,p_venue_id) THEN
    RAISE EXCEPTION 'You can only edit venues assigned to you.';
  END IF;
  IF p_name IS NULL OR char_length(btrim(p_name)) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'Venue name must be between 2 and 120 characters.';
  END IF;
  IF coalesce(p_timezone,'') NOT IN ('Europe/London','Europe/Dublin','UTC') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=p_timezone) THEN
      RAISE EXCEPTION 'Choose a valid time zone.';
    END IF;
  END IF;
  IF p_status NOT IN ('active','inactive') THEN RAISE EXCEPTION 'Invalid venue status.'; END IF;
  IF v_role='manager' AND p_status <> 'active'
     AND (p_venue_id IS NULL OR NOT EXISTS (
       SELECT 1 FROM public.venues
       WHERE id=p_venue_id AND company_id=p_company_id AND status=p_status
     )) THEN
    RAISE EXCEPTION 'Only an owner or administrator can deactivate a venue.';
  END IF;
  IF p_venue_id IS NULL THEN
    INSERT INTO public.venues(company_id,name,address,timezone,status)
    VALUES(p_company_id,btrim(p_name),nullif(btrim(p_address),''),p_timezone,p_status)
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.venues
    SET name=btrim(p_name), address=nullif(btrim(p_address),''), timezone=p_timezone,
        status=CASE WHEN v_role IN ('owner','admin') THEN p_status ELSE status END,
        updated_at=now()
    WHERE id=p_venue_id AND company_id=p_company_id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'Venue not found in this company.'; END IF;
  END IF;
  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'A venue with that name already exists in this company.';
END;
$function$;
