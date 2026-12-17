-- The app now keeps the NPSSO token in tab memory only. Remove the unused server-side credential table.
drop table if exists public.psn_credentials;
