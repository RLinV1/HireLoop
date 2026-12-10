# 2026-12-10: self-hosting stack and autofill extension

## What changed
- **Imported WorkIt's MIT code only** (backend, frontend, scout, scraper,
  docs) from github.com/workitjobs/workit, with fresh git history. Left out:
  `autofiller_extension/`, `apply-agent/` (desktop app, EULA), the private
  `fill-engine` submodule, and WorkIt's CI/deploy tooling (`.github/`,
  `.sandcastle/`, `.superset/`). Their licenses forbid copying them or giving
  them to an AI tool, so **never fetch or read them** (not from upstream git
  history either).
- **No calls to WorkIt's servers.** Defaults that pointed at workitjobs.ai now
  come from env vars (`WEB_URL`, `SES_FROM_EMAIL` empty = email off,
  `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL`,
  `NEXT_PUBLIC_EXTENSION_INSTALL_URL`). See `selfhost/NO-PHONE-HOME.md`.
- **Self-hosted stack** in `selfhost/docker-compose.yml`: Postgres
  (supabase/postgres), GoTrue auth signing ES256 tokens, Storage, a Caddy
  gateway (instead of Kong, which sends usage reports), Mailpit, a bucket
  creator, `migrate`, `api`, `web`, and `ollama` under profile `local-llm`.
  `selfhost/supabase/generate-keys.sh` writes `selfhost/.env`.
- **Backend settings added:** `SUPABASE_PUBLIC_URL` (signed storage URLs and
  OAuth redirects rewritten for the browser), `AUTH_AUTOCONFIRM` (sign up
  without email), `SUPABASE_ANON_KEY`, `AI_AUTOFILL_CAP`/`AI_AUTOFILL_SHARE`.
  Fixed: an empty `TURNSTILE_SECRET_KEY` blocked every signup.
- **New autofill API** `backend/app/routers/autofill.py`: `/autofill/config`,
  `/autofill/session` (+ `/refresh`, password sign-in proxied to GoTrue,
  5 failures per email per 15 min), `/autofill/me`, `/autofill/draft` (LLM
  draft for written questions, no invented facts).
- **New Chrome extension** `extension/` (original, MV3): fills applications
  on Greenhouse, Lever, Ashby, Workday, SmartRecruiters and generic forms
  from the user's data, attaches the resume, shows a review panel. It never
  submits, never touches CAPTCHAs, and only talks to the configured server.
- Removed one test that read the deleted extension's files.

## Verified
- Whole stack from fresh volumes: migrations, signup, sign-in, `/auth/me`,
  avatar upload with a browser-reachable signed URL, web UI sign-in via
  Playwright, 1096 jobs imported.
- Backend: ruff clean on changed files; focused pytest against the stack's
  Postgres passed. Frontend typecheck, lint, `npm test` passed.
- Extension: 34 unit tests; headless Chromium run on own fixture pages
  against a stand-in API (8/8 checks).

## Not verified / open items
- The extension has not been run against the real backend in a browser, nor
  on real job sites. Next step: intensive end-to-end testing of auto-apply.
- Resume PDF rendering (Tectonic) and LLM features weren't exercised in the
  build sandbox (network blocked); normal builds include Tectonic.
- Upstream features that depended on the left-out pieces (Auto Apply desktop
  page, extension rules/fill-report routes) are still in the code and
  inert. Consider hiding their UI.
- Legal pages (`frontend/src/app/(landing)/privacy`, `terms`) still describe
  WorkIt; rewrite before inviting users.
- No CI yet (upstream's was removed).
- Upstream branding (WorkIt name in UI and docs) not yet renamed to HireLoop.

## How to pick up
`./selfhost/supabase/generate-keys.sh && docker compose -f
selfhost/docker-compose.yml up -d --build --wait`, then
http://localhost:3000. Extension: load `extension/` unpacked in
chrome://extensions and point it at http://localhost:8000.
