-- Phase 1: venue policy, direct-update grant and legacy document storage hardening.
-- Prepared only. Do not apply to production without review and approval.
-- Legacy document object path contract: <company_uuid>/<venue_uuid>/<filename>.

DROP POLICY IF EXISTS "Company managers can update venues" ON public.venues;

REVOKE UPDATE ON TABLE public.venues FROM PUBLIC, anon, authenticated;
REVOKE UPDATE (id, company_id, name, address, timezone, status, created_at, updated_at)
  ON TABLE public.venues FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.prevent_venue_company_id_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'A venue cannot be moved to another company.';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.prevent_venue_company_id_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS prevent_venue_company_id_change ON public.venues;
CREATE TRIGGER prevent_venue_company_id_change
BEFORE UPDATE OF company_id ON public.venues
FOR EACH ROW
EXECUTE FUNCTION private.prevent_venue_company_id_change();

-- Replace legacy workspace-scoped checks with company + venue scoped checks.
DROP POLICY IF EXISTS tavernstack_documents_select ON storage.objects;
DROP POLICY IF EXISTS tavernstack_documents_upload ON storage.objects;
DROP POLICY IF EXISTS tavernstack_documents_update ON storage.objects;
DROP POLICY IF EXISTS tavernstack_documents_delete ON storage.objects;

CREATE POLICY tavernstack_documents_upload
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
);

CREATE POLICY tavernstack_documents_select
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
)
WITH CHECK (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
);

CREATE POLICY tavernstack_documents_delete
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
);

  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
)
WITH CHECK (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
);

CREATE POLICY tavernstack_documents_delete
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
);

  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
);

CREATE POLICY tavernstack_documents_update
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
)
WITH CHECK (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
);

CREATE POLICY tavernstack_documents_delete
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'tavernstack-documents'
  AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.has_company_role(
    ((storage.foldername(name))[1])::uuid,
    ARRAY['owner','admin','manager']::text[]
  )
  AND private.can_access_venue(
    ((storage.foldername(name))[1])::uuid,
    ((storage.foldername(name))[2])::uuid
  )
);
