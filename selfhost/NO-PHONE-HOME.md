# No phone home

What a self-hosted HireLoop can still contact, and how to turn each one off.
With the defaults below, nothing in `backend/`, `scout/`, `scraper/`,
`frontend/` or `extension/` contacts a server run by the HireLoop authors or
by the WorkIt project it was built on. There is no analytics or tracking
script.

## Defaults that used to point elsewhere

| What | Now | Setting |
|---|---|---|
| Links in emails and the allowed link host for notices | `http://localhost:3000` | `WEB_URL` (backend) |
| The From address of alert emails | Empty, so no email is sent | `SES_FROM_EMAIL` (backend) |
| The page-fetch User-Agent | `HireLoop-BriefCheck/1.0`, no project host in it | none |
| The share-card base address | `http://localhost:3000` | `NEXT_PUBLIC_SITE_URL` (build time) |
| The "Add to Chrome" link | `/extension-setup` on your own site | `NEXT_PUBLIC_EXTENSION_INSTALL_URL` (build time) |
| The upstream desktop-app download button | Unset, so the button is disabled | `NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL` (build time) |

## Third parties the app can still contact

| Host | From | What for | Setting | Off by default? |
|---|---|---|---|---|
| Your own Supabase services (in the stack) | backend, web server, browser | Auth, Storage, Postgres | `SUPABASE_URL`, `DATABASE_URL` | Required. They run in your Compose stack. |
| Your LLM endpoint | backend | Scout, Tailor, resume reading | `SCOUT_BASE_URL`, `SCOUT_ENDPOINTS*` | Yes. The default is local Ollama (`ollama` service, profile `local-llm`). |
| `registry.ollama.ai` and its download hosts | your Ollama | A model download a user starts with **Download** in Settings > AI Models (or `ollama pull`) | Only when a user clicks Download | Yes. Nothing is fetched until someone asks. |
| `generativelanguage.googleapis.com` | backend | Embeddings | `EMBEDDING_PROVIDER=gemini` | Yes (`none`). |
| `challenges.cloudflare.com` | browser, servers | Turnstile captcha on sign-up | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Yes (empty). |
| `cdn.brandfetch.io` | browser | Company logos | `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID` | Yes (empty). |
| AWS SES | backend | Job-alert emails | `SES_FROM_EMAIL`, `AWS_REGION` | Yes (empty). |
| Your SMTP server | auth | Sign-up and reset mail | `SMTP_*` | Mailpit in the stack by default. |
| `smtp.gmail.com:465`, or `oauth2.googleapis.com` and `gmail.googleapis.com` | backend (the browser visits `accounts.google.com` for OAuth) | Gmail notifications from each user's own Gmail (`docs/gmail-notifications.md`) | `GMAIL_ENCRYPTION_KEY`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, and each user's own Connect | Yes. Nothing is sent until a user connects Gmail. |
| `accounts.google.com` | browser, auth | Google sign-in | `GOOGLE_AUTH_ENABLED`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Yes (false). |
| `claude.ai` | browser (links only) | "Add to Claude" links | `CLAUDE_CONNECTOR_LINK` | Links only. Nothing loads. |
| Company job boards and hiring systems (Greenhouse, Ashby, Lever, Workable and others) | `jobs` service | Reading job postings, as `hireloop-scraper/0.1`, honouring robots.txt | `JOBS_REFRESH_HOURS`; `docker compose ... stop jobs` | No. It runs at start-up and every 3 hours. |
| `raw.githubusercontent.com` | `jobs` service | Simplify's and Jobright's public GitHub lists of software postings (`backend/app/scraper/lists.py`), four files a round, honouring robots.txt | `JOBS_LISTS=0` | No. It runs with each round. |
| `jobright.ai` | browser (links only) | Apply Now on a posting only Jobright's list names opens Jobright's page for it | `JOBS_LISTS=0` | Links only. |
| Employer pages | backend page fetch | Company brief checks | Only when used | n/a |
| `api.github.com` | web server | Whether a newer HireLoop release exists, shown in the account menu (`docs/releases.md`). Sends only the request: no data about you or your stack. | `UPDATE_CHECK=off` | No. At most once every 12 hours. |
| `www.google.com/s2/favicons` | browser | Favicon logos for companies whose job board names only a website | none | No. It tells Google the company domain and your IP when such a logo is drawn. |
| Hosts of the hiring systems' logo images | browser | Company logos the scraper found | none | No. Images load straight from those hosts. |
| `fonts.googleapis.com`, `fonts.gstatic.com` | `next build` only | Fonts are downloaded at build time and self-hosted | none | Build time only. Browsers never contact Google Fonts. |

## The extension

`extension/` talks only to the server address you configure. It has no
analytics and loads no remote code. A test (`extension/test/no-remote.test.js`)
guards that.

## Not neutralized

- Inherited upstream features whose code is still in the repo but inert
  (the `/apply-app` routes, the extension-rules and fill-report routes, the
  desktop download page) depend on pieces that are not here. Do not rely on
  them.
