# TavernStack authentication email templates

These responsive, table-based HTML templates use TavernStack's charcoal and warm-gold identity and preserve Supabase's secure `{{ .ConfirmationURL }}` token link.

## Supabase Auth template mapping

| Supabase template | Subject | File |
|---|---|---|
| Confirm signup | Welcome to TavernStack — confirm your email | `confirmation.html` |
| Reset password | Reset your TavernStack password | `recovery.html` |
| Invite user | You've been invited to TavernStack | `invite.html` |
| Magic link | Your secure TavernStack sign-in link | `magic-link.html` |
| Change email address | Confirm your new TavernStack email address | `email-change.html` |

Paste each file's HTML into the matching template in Supabase Authentication → Email Templates, and set the matching subject.

## Production auth URLs

Set Supabase Authentication → URL Configuration:

- Site URL: `https://alljason.co.uk/pub/app/`
- Additional redirect URL: `https://alljason.co.uk/pub/app/**`

The app now explicitly passes the production URL for signup confirmation and password reset redirects.

## Sending limitation

The Supabase built-in email service is for testing and restricts delivery to pre-authorised project team addresses. For a public SaaS, configure a custom SMTP sender before inviting customers. On eligible Free-plan projects created on or after 3 June 2026, Supabase also requires custom SMTP (or another eligible sending route / plan) before custom email templates can be saved. No SMTP credentials or paid service have been added here.

See: https://supabase.com/docs/guides/auth/auth-email-templates and https://supabase.com/docs/guides/auth/auth-smtp
