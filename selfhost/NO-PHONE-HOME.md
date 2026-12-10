# No phone home

What a self-hosted WorkIt can still contact, and how to turn each off. With
the defaults below, nothing in `backend/`, `scout/`, `scraper/` or
`frontend/` contacts WorkIt's own servers (`workitjobs.ai` or any subdomain),
and there is no analytics or tracking script.

Not covered here: `autofiller_extension/`, `apply-agent/` and the
`fill-engine` submodule (separately licensed, not reviewed), and the
upstream GitHub Actions workflows (see the end).

## WorkIt's own servers

| Host | What used it | Now | Env var |
|---|---|---|---|
| `workitjobs.ai` (links in emails) | `backend` `WEB_URL` default | Default `http://localhost:3000` | `WEB_URL` (backend) |
| `alerts@workitjobs.ai` (From address) | `backend` `SES_FROM_EMAIL` default | Default empty: no email is sent at all | `SES_FROM_EMAIL` (backend) |
| `workitjobs.ai` (notice / alert link allow-list) | `services/notices.py` `check_link` | Allowed host is `WEB_URL`'s host | `WEB_URL` (backend) |
| `workitjobs.ai` (page-fetch User-Agent) | `services/page_fetch.py` | Removed from the UA string (`WorkIt-BriefCheck/1.0`) | none |
| `api.workitjobs.ai` | `scripts/clock_check.py` default | Default `http://localhost:8000/health` | `--url` flag |
| `workitjobs.ai` (share-card `metadataBase`) | `frontend/src/app/layout.tsx` | Default `http://localhost:3000` | `NEXT_PUBLIC_SITE_URL` (build time) |
| `downloads.workitjobs.ai` (Mac app DMG) | Auto Apply > Desktop App tab | Default unset: button disabled | `NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL` (build time) |
| Chrome Web Store listing of WorkIt's extension (which talks to WorkIt's API) | "Add to Chrome" links | Default `/extension-setup` on your own site | `NEXT_PUBLIC_EXTENSION_INSTALL_URL` (build time) |

## Third parties the app can still contact

| Host | From | What for | Controlled by | Off by default? |
|---|---|---|---|---|
| Your Supabase project (`*.supabase.co`, or a self-hosted Supabase) | backend, browser | Auth, Storage, Postgres | `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `DATABASE_URL` | No, required (point it at self-hosted Supabase to keep it local) |
| `challenges.cloudflare.com` | browser (widget), backend + frontend server (verify) | Turnstile captcha on sign-up / sign-in | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Yes (empty) |
| `cdn.brandfetch.io` | browser | Company logos on the Jobs feed | `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID` | Yes (empty) |
| `email.*.amazonaws.com` (AWS SES) | backend | Job alert, notice and fix-report emails | `SES_FROM_EMAIL`, `AWS_REGION` | Yes (empty `SES_FROM_EMAIL`) |
| `accounts.google.com`, `oauth2.googleapis.com` | browser, frontend server | Google sign-in via WorkIt's own callback | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Yes (unset; falls back to Supabase's provider) |
| `smtp.gmail.com:465`, or `oauth2.googleapis.com` + `gmail.googleapis.com` | backend (browser visits `accounts.google.com` for OAuth) | Gmail notifications from each user's own Gmail (`docs/gmail-notifications.md`) | `GMAIL_ENCRYPTION_KEY`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, and each user's own Connect | Yes (nothing is sent until a user connects Gmail) |
| Your LLM endpoint (Groq, Gemini, ...) | backend / scout | Scout, tailoring, resume reading | `SCOUT_BASE_URL`, `SCOUT_ENDPOINTS*` | Yes: default is local Ollama (`http://localhost:11434/v1`; in `selfhost/docker-compose.yml` the `ollama` service, profile `local-llm`) |
| `generativelanguage.googleapis.com` | backend | Embeddings | `EMBEDDING_PROVIDER=gemini` | Yes (`none`) |
| `www.google.com/s2/favicons` | browser | Favicon logos for companies whose job board names only a website (stored by the scraper), and decorative logos on the marketing home page | none | No. Leaks the company domain and the visitor's IP to Google when such a logo is drawn |
| Job board hosts (`*.cdn.greenhouse.io`, `app.ashbyhq.com`, `lever-client-logos.s3.*`, `workablehr.s3.*`, `*.bamboohr.com`) | browser | Company logos the scraper found | none | No (images load straight from the board; `next start` runs with the image optimizer off unless `VERCEL` is set) |
| Job boards and discovery sources (Greenhouse, Ashby, Lever, Workable, SmartRecruiters, Jobvite, Rippling, TikTok, Wikidata, GitHub, HN Algolia, DuckDuckGo, Google Custom Search) | scraper | Scraping job postings | Only when you run the scraper | Yes (scraper runs only when started) |
| Employer pages | backend `page_fetch` | Company brief checks | Only when used | n/a |
| `claude.ai` | browser (links only) | "Add to Claude" connector links | `CLAUDE_CONNECTOR_LINK` | Links only, nothing loads |
| `fonts.googleapis.com` / `fonts.gstatic.com` | `next build` only | `next/font/google` downloads Inter, Geist Mono, Plus Jakarta Sans, Google Sans at build time and self-hosts them | none | Build time only; browsers never contact Google Fonts |

## Not neutralized here

- **Legal pages** (`frontend/src/app/(landing)/privacy`, `terms`) name
  workitjobs.ai and WorkIt's company as text. Nothing loads from it, but the
  text is WorkIt's policy, not yours: rewrite both pages before going public.
- **GitHub Actions** (`.github/workflows/`): `deploy.yml`,
  `deploy-preview.yml`, `publish-app.yml`, `job-alerts.yml` (sets
  `WEB_URL: https://workitjobs.ai`) and others target WorkIt's
  infrastructure. Scheduled workflows are off in a fresh fork; keep them off
  or edit them before enabling.
- `frontend/wrangler*.jsonc` route the Cloudflare deploy to workitjobs.ai and
  set `API_URL=https://api.workitjobs.ai`. Used only by `npm run cf:*`, not
  by `next start`.
- The Chrome extension and the desktop app (`autofiller_extension/`,
  `apply-agent/`) were not reviewed: their own defaults may point at
  WorkIt's API.
