CREATE INDEX platform_invitations_organisation_id_idx ON public.platform_invitations(organisation_id) WHERE organisation_id IS NOT NULL;
CREATE INDEX platform_invitations_workspace_id_idx ON public.platform_invitations(workspace_id) WHERE workspace_id IS NOT NULL;
