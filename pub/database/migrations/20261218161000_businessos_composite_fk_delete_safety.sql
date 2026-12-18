-- Keep company ownership intact when a location or contact is removed.
-- PostgreSQL 15+ supports setting only the nullable member of a composite FK.
alter table public.business_contacts
  drop constraint if exists business_contacts_company_id_venue_id_fkey;
alter table public.business_contacts
  add constraint business_contacts_company_venue_fk
  foreign key(company_id,venue_id) references public.venues(company_id,id)
  on delete set null (venue_id);

alter table public.business_jobs
  drop constraint if exists business_jobs_company_id_venue_id_fkey;
alter table public.business_jobs
  add constraint business_jobs_company_venue_fk
  foreign key(company_id,venue_id) references public.venues(company_id,id)
  on delete set null (venue_id);

alter table public.business_jobs
  drop constraint if exists business_jobs_company_id_contact_id_fkey;
alter table public.business_jobs
  add constraint business_jobs_company_contact_fk
  foreign key(company_id,contact_id) references public.business_contacts(company_id,id)
  on delete set null (contact_id);
