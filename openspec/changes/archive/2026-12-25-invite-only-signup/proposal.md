## Why

A HireLoop on a public address lets anyone who finds it make an account. Its owner wants only the people they invite, and wants every new account to prove its email. Putting Cloudflare Access in front covers the website but not the API address, which the extension and the Claude connection need open. Behind Cloudflare the API would also see Cloudflare's address instead of the visitor's, so limits kept per address would treat many people as one.

## What Changes

- `SIGNUP_ALLOWED_EMAILS` lists the emails (or `@domain`) that may sign up. Empty keeps sign-up open. Email and Google or LinkedIn sign-up both follow it.
- The live hosts always ask for the emailed confirmation link, whatever their `.env` says.
- The live hosts' Caddy takes the visitor's address from Cloudflare, only when the request comes from Cloudflare.
- CI validates both hosts' Caddyfiles.

## Impact

`backend/app/routers/auth.py`, `backend/app/config.py`, `frontend/src/app/login/page.tsx`, `frontend/src/lib/oauth-finish.ts`, `selfhost/`, `infra/*/host/`, `.github/workflows/infra.yml`. No migration.
