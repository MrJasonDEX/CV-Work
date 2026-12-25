# Maci's Magical World

A private, tablet-first play world for Maci, published at `https://alljason.co.uk/Maci/`.

## Features
- First-visit welcome, a one-time grown-up setup gate, age selection and six-digit passcode creation.
- Returning visits ask for the passcode.
- Profile age and game progress are stored in the existing Supabase project.
- Passcodes are PBKDF2-hashed server-side with a random salt; the raw passcode is never stored.
- Private database tables have RLS enabled and no anon/authenticated table grants.
- A private session token is held only in memory for the current visit; reloading asks for the passcode again.
- No public chat, profiles, uploads, adverts, purchases or third-party accounts.

## Supabase
Project ref: `jtuujmfivkmwezwsckxm`

New isolated objects:
- `public.maci_profiles`
- `public.maci_sessions`
- `public.maci_setup_keys` (one-time parent setup key hash; consumed on use)
- Edge Function: `maci-profile`

The Edge Function uses the Supabase server-side secret key from the Edge Function environment. No service key is included in this repository or the browser.

## Parent notes
- Maci's age is stored because the setup asks for it; only the number is stored.
- Choose a six-digit code with Maci and keep a parent copy somewhere safe. The app intentionally does not provide a public password-reset route.
- The six-digit code has a five-attempt lockout followed by a 15-minute wait.
- This is a family play space, not a child social network. The art canvas is local to the current iPad/browser session and is not uploaded.

The one-time parent setup code is shared separately with the parent in the setup conversation. It is stored only as a SHA-256 hash and consumed when the profile is created.
