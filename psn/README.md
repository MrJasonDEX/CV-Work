# PSN Unfriender — Browser edition

A separate browser-based implementation of the PSN Unfriender desktop tool.

## Location
- Browser app: `https://alljason.co.uk/psn/`
- Supabase project: personal AllJason project (`jtuujmfivkmwezwsckxm`), not the TavernStack/Bar Stock AI project.
- Edge Function: `psn-unfriender`

## Features in this build
- Supabase email-link sign-in
- Responsive desktop/mobile interface
- PSN connection via NPSSO token
- Server-side PSN authentication and friend sync
- Keep/review classifications and regex whitelist settings
- Search, filtering, bulk selection and protected-friend checks
- Notes and tags
- JSON backups, import/export, backup comparison and CSV export
- Activity log and light/dark theme
- Encrypted credential storage in a server-only table inaccessible to browser roles
- RLS isolation for each user's friends, settings, backups and activity

## Required one-time deployment setting
The Edge Function requires a server-side secret named `PSN_CREDENTIALS_KEY`, at least 32 characters long. Generate a unique random value and set it in Supabase Dashboard → Edge Functions → Secrets. Never put it in this folder, the browser, GitHub, or a SQL migration.

The function uses Supabase's built-in `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` environment variables. The browser only contains the project's publishable key.

## Deployment
1. Deploy `supabase/functions/psn-unfriender/index.ts` as Edge Function `psn-unfriender` with JWT verification enabled.
2. In Supabase Dashboard → Edge Functions → Secrets, add `PSN_CREDENTIALS_KEY` with a unique random value of at least 32 characters (for example, generate one locally with `openssl rand -hex 32`).
3. Ensure Supabase Auth → URL Configuration → Redirect URLs includes `https://alljason.co.uk/psn/` (the exact path).
4. Open `https://alljason.co.uk/psn/`, sign in, then connect your own PSN account.

## Security notes
- The NPSSO credential is sent only to the authenticated Edge Function over HTTPS.
- The raw NPSSO value is encrypted with AES-GCM before it is stored.
- Credential ciphertext is stored in a table with RLS enabled and all browser-role privileges revoked; only the Edge Function service role can access it.
- Removal requires explicit confirmation, is limited to ten per request, and rejects friends marked Keep.
- PlayStation endpoints used by the original Python tool are undocumented internal endpoints and may change or be restricted by Sony. This is an independent community tool and is not affiliated with Sony or PlayStation.
