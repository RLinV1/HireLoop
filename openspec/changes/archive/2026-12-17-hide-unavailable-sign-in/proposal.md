## Why

On a self-hosted stack Google sign-in is off by default (`GOOGLE_AUTH_ENABLED=false`) and the Compose file has no LinkedIn setting. Login, sign-up, the marketing pages and Settings still drew "Continue with Google" and "Continue with LinkedIn". Pressing one ended on "We couldn't sign you in with Google or LinkedIn", and the auth service logged "provider is not enabled".

## What Changes

- A provider's button is drawn only when it can work. Google: HireLoop's own Google callback is set up, or the auth service has Google on. LinkedIn: the auth service has `linkedin_oidc` on. The answer comes from the auth service's public `GET /auth/v1/settings`, read on the server with a 2 second limit and kept for 60 seconds.
- If the settings cannot be read, both buttons are drawn, so one failed request never removes them from the live site. A button that cannot work then ends on the sign-in screen's message. A failed read is kept for 10 seconds.
- With neither provider, `/login` and `/signup` show only the email form, with no gap and no "or sign in with email" line.
- The marketing pages are prerendered, so they ask `GET /api/sign-in-providers` once after loading and remove a button the server says cannot work. The answer holds two booleans and nothing else.
- Settings > Security draws a provider's row only when it can work or is already connected, and draws no Sign-In Methods card when there is none.
- The sign-in failure message names only the providers shown.

Not changed: sign-in itself, sessions, account linking, the Compose stack.

## Impact

`frontend/src/lib/sign-in-providers*.ts`, `frontend/src/app/api/sign-in-providers/`, `components/auth-alternatives.tsx`, `(landing)/social-sign-up.tsx`, `(landing)/provider-gate.tsx`, `login/page.tsx`, Settings security section; `frontend/docs/auth.md`, `selfhost/supabase/README.md`.
