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
- PSN credential held only in tab memory; no token is persisted by the app
- RLS isolation for each user's friends, settings, backups and activity

## Credential handling
The NPSSO token is kept only in the active browser tab's memory and sent over HTTPS to the authenticated Edge Function when syncing or removing friends. It is never written to the database, local storage, session storage, GitHub, or backups. Refreshing or closing the tab clears the connection, so reconnect before syncing again. This avoids needing a separately configured encryption secret and avoids retaining a long-lived PSN credential server-side.

## Deployment
1. Deploy `supabase/functions/psn-unfriender/index.ts` as Edge Function `psn-unfriender` with JWT verification enabled.
2. Ensure Supabase Auth → URL Configuration → Redirect URLs includes `https://alljason.co.uk/psn/` (the exact path).
3. Open `https://alljason.co.uk/psn/`, sign in, then connect your own PSN account.

## Security notes
- The NPSSO credential is sent only to the authenticated Edge Function over HTTPS.
- The raw NPSSO value is not persisted; it exists in the active tab's memory only and is sent over HTTPS for authenticated requests.
- Removal requires explicit confirmation, is limited to ten per request, and rejects friends marked Keep. Reconnect after refreshing or closing the app.
- PlayStation endpoints used by the original Python tool are undocumented internal endpoints and may change or be restricted by Sony. This is an independent community tool and is not affiliated with Sony or PlayStation.
