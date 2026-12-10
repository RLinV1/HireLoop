# Self-hosting WorkIt

Everything WorkIt needs runs from one Compose file on your own server: the
web app, the API, Postgres, and the parts of Supabase the app uses (Auth and
Storage). Nothing is hosted elsewhere and nothing reports to the original
project's servers (`NO-PHONE-HOME.md`).

```
browser ──▶ web (Next.js, :3000) ──▶ api (FastAPI) ──▶ db (Postgres + pgvector)
   │                  │                   │
   └────▶ supabase gateway (:54321) ◀─────┘     auth (GoTrue) · storage · mailpit
          (signed file links, OAuth)             optional: ollama (local model)
```

## Requirements

- A Linux machine (or macOS/Windows with Docker Desktop) with **Docker Engine
  24+ and the Compose plugin** (`docker compose version`).
- **About 4 GB of RAM** and 10 GB of disk for the stack. Add 4 to 8 GB of RAM
  and 5 GB of disk if you run the model locally with Ollama.
- Internet access while building (npm, PyPI, GitHub for Tectonic, Google
  Fonts) and for whatever model provider you choose.

For a public deployment you also need:

- **A domain name and HTTPS** (a reverse proxy in front, below).
- **An AI model**: an API key for any OpenAI-compatible provider (Groq,
  OpenAI, Gemini, OpenRouter, a vLLM server, ...), or the bundled Ollama.
- **SMTP (optional)**: for signup confirmation and password-reset emails.
  Without it, set `AUTH_AUTOCONFIRM=true` (below).

## Quick start (one computer)

```sh
git clone <this repository> workit && cd workit
sh selfhost/supabase/generate-keys.sh      # writes selfhost/.env with fresh secrets
# edit selfhost/.env: choose a model (below); everything else has defaults
docker compose -f selfhost/docker-compose.yml up -d --build --wait
```

The first build takes several minutes. Then open **http://localhost:3000** and
sign up. Confirmation emails land in Mailpit at **http://localhost:8025**;
click the link there, then sign in.

What `up` starts, in order: `db` → `auth` → `migrate` (applies the database
migrations, then exits) and `storage` → `supabase-buckets` (creates the
storage buckets, then exits) → `supabase` (the gateway) → `api` → `web`.
Each waits for the one before to be healthy. Check with:

```sh
docker compose -f selfhost/docker-compose.yml ps
curl http://localhost:8000/health/db       # {"status":"ok","database":"reachable"}
```

All ports are bound to 127.0.0.1, so nothing is reachable from other machines
until you add a reverse proxy.

| Port (host) | Service | Who needs it |
|---|---|---|
| 3000 | web app | people (through your proxy) |
| 54321 | Supabase gateway | browsers: signed file links (photos, resumes), OAuth (through your proxy) |
| 8000 | API | the browser extension and the Claude MCP server (`docs/claude-mcp.md`), if you use them; debugging |
| 8025 | Mailpit | you, while you have no SMTP |
| 54322 | Postgres | you: debugging, backups |

## Configuration

All settings are in `selfhost/.env`, which `generate-keys.sh` creates from
`selfhost/.env.example` (every variable is explained there). Compose passes
them to the containers; the repository's root `.env` is not used. After a
change: `docker compose -f selfhost/docker-compose.yml up -d`. Values the web
app is built with (`SITE_URL`, the keys, `TURNSTILE_SITE_KEY`,
`BRANDFETCH_CLIENT_ID`, `EXTENSION_INSTALL_URL`, `DESKTOP_DOWNLOAD_URL`) need
`up -d --build` instead.

`generate-keys.sh` fills only the secrets (`POSTGRES_PASSWORD`, `JWT_*`,
`ANON_KEY`, `SERVICE_ROLE_KEY`) and never overwrites one that is set. Keep
`selfhost/.env` private and back it up: without it the database and the
signed-in sessions can't be opened.

### The AI model

Scout (the job assistant), Tailor and resume reading call one
OpenAI-compatible chat endpoint. Pick one:

**a) Bring your own key.** Prompts go to that provider. In `selfhost/.env`:

```sh
# Groq
SCOUT_BASE_URL=https://api.groq.com/openai/v1
SCOUT_MODEL=openai/gpt-oss-120b
SCOUT_REASONING_EFFORT=low
SCOUT_API_KEY=<your key>

# or OpenAI
SCOUT_BASE_URL=https://api.openai.com/v1
SCOUT_MODEL=gpt-5-mini
SCOUT_REASONING_EFFORT=minimal
SCOUT_API_KEY=<your key>

# or Gemini
SCOUT_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
SCOUT_MODEL=gemini-3.5-flash-lite
SCOUT_REASONING_EFFORT=minimal
SCOUT_API_KEY=<your key>
```

then `docker compose -f selfhost/docker-compose.yml up -d api`. For a
fallback chain across providers, set `SCOUT_ENDPOINTS` (one line of JSON;
format in `.env.example` and `scout/CLAUDE.md`).

**b) Local model with Ollama.** Nothing leaves the machine. Leave the
`SCOUT_*` values empty and start the optional `ollama` service, then pull the
model once (about 3.5 GB):

```sh
docker compose -f selfhost/docker-compose.yml --profile local-llm up -d
docker compose -f selfhost/docker-compose.yml exec ollama ollama pull qwen3.5:4b
```

Use `qwen3.5:9b` (and `SCOUT_MODEL=qwen3.5:9b`) on a machine with 16 GB or
more; it is noticeably better at tool calls. For a GPU, add the usual
`deploy.resources.reservations.devices` block to the `ollama` service in a
`docker-compose.override.yml`. Pass `--profile local-llm` to every later `up`
too, or set `COMPOSE_PROFILES=local-llm` in your shell.

With no model reachable, the app still works; the AI features answer that
they are offline.

### Email

- **Default:** every email goes to Mailpit (http://localhost:8025); nothing
  reaches a real inbox. Fine for trying it out.
- **Real email:** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`,
  `SMTP_ADMIN_EMAIL` (the From address) and `SMTP_SENDER_NAME`, then
  `up -d auth`.
- **No email at all:** `SMTP_HOST=` and `AUTH_AUTOCONFIRM=true`, then
  `up -d auth api`. New accounts are confirmed as they are made and can sign
  in at once (the "Check your inbox" page still appears; just go to Sign In).
  Anyone who can open your signup page can then make an account with any
  address, and password reset won't work, so use this on private servers.

Details: `selfhost/supabase/README.md`, "Email".

## Production: domain and HTTPS

Run a reverse proxy on the host that terminates TLS and forwards to the two
local ports. Browsers need to reach **the web app** and **the Supabase
gateway**; give each a hostname (or put the gateway under a path, below).

1. DNS: point `jobs.example.com` and `supabase.example.com` at the server.
2. `selfhost/.env`:

   ```sh
   SITE_URL=https://jobs.example.com
   SUPABASE_PUBLIC_URL=https://supabase.example.com
   # only if you publish the API for the extension / Claude connector:
   API_PUBLIC_URL=https://api.example.com
   ```

   `SUPABASE_PUBLIC_URL` is what the API puts in front of the file links it
   gives browsers (profile photos, resume downloads) and what Auth uses for
   its own links, so it must be the gateway's public HTTPS address.
   Leave `SUPABASE_JWT_ISSUER` unset.
3. Rebuild and restart: `docker compose -f selfhost/docker-compose.yml up -d --build --wait`.
4. The proxy. With [Caddy](https://caddyserver.com) (automatic certificates),
   `/etc/caddy/Caddyfile`:

   ```
   jobs.example.com {
       reverse_proxy 127.0.0.1:3000
   }
   supabase.example.com {
       reverse_proxy 127.0.0.1:54321
   }
   # optional
   api.example.com {
       reverse_proxy 127.0.0.1:8000
   }
   ```

   With nginx, one `server` block per hostname with
   `proxy_pass http://127.0.0.1:3000;` (or `:54321`, `:8000`),
   `proxy_set_header Host $host;`, `proxy_set_header X-Forwarded-Proto $scheme;`,
   `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` and
   `client_max_body_size 10m;` (uploads are up to 5 MB), plus certificates
   from certbot.

   One hostname only? Serve the gateway under a path, e.g.
   `SUPABASE_PUBLIC_URL=https://jobs.example.com/supabase` and in Caddy
   `handle_path /supabase/* { reverse_proxy 127.0.0.1:54321 }` before the
   catch-all `reverse_proxy 127.0.0.1:3000`.
5. Use real SMTP (above) or keep `AUTH_AUTOCONFIRM=false` and accept that
   only you can confirm accounts. Consider Cloudflare Turnstile
   (`TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`) against bot signups.
6. Keep Mailpit, Postgres (54322) and, unless you need it, the API (8000)
   off the internet: they are bound to 127.0.0.1 and your proxy doesn't
   forward them.

Optional Google sign-in: `selfhost/supabase/README.md`, "Google sign-in". The
sign-in page shows Google and LinkedIn buttons either way; until a provider
is set up, pressing one shows "provider is not enabled".

## Backups

Your data is in three Docker volumes (prefixed with the project name,
`workit_`): `db-data` (Postgres: accounts, profiles, everything),
`storage-data` (uploaded resumes and photos) and `ollama-data` (downloaded
models; skip it). Plus `selfhost/.env`.

```sh
mkdir -p backups
# Database, consistent while running:
docker compose -f selfhost/docker-compose.yml exec -T db \
  pg_dump -U postgres -Fc postgres > backups/workit-$(date +%F).dump
# Files:
docker run --rm -v workit_storage-data:/data:ro -v "$PWD/backups":/out alpine \
  tar czf /out/storage-$(date +%F).tgz -C /data .
cp selfhost/.env backups/env-$(date +%F)
```

Restore onto a fresh install (same `selfhost/.env`):

```sh
docker compose -f selfhost/docker-compose.yml up -d --wait db
docker compose -f selfhost/docker-compose.yml exec -T db \
  pg_restore -U postgres -d postgres --clean --if-exists < backups/workit-YYYY-MM-DD.dump
docker run --rm -v workit_storage-data:/data -v "$PWD/backups":/in alpine \
  tar xzf /in/storage-YYYY-MM-DD.tgz -C /data
docker compose -f selfhost/docker-compose.yml up -d --wait
```

Store backups off the server, and keep them as private as the database:
they contain people's resumes.

**Keep `SITE_ACCOUNTS_KEY` with the database backup.** The passwords the
extension makes for job sites (Workday, iCIMS...) are stored encrypted with
it; a database restored without the same key can't open them. The
`cp selfhost/.env` line above keeps it. `generate-keys.sh` never replaces
it, `--rotate-jwt` included.

## Upgrading

```sh
# back up first (above)
git pull
docker compose -f selfhost/docker-compose.yml up -d --build --wait
```

`migrate` applies any new database migrations before the new API starts.
If it fails, the API does not start; read
`docker compose -f selfhost/docker-compose.yml logs migrate`. Supabase image
versions are pinned in `docker-compose.yml` and change only with the
repository.

## Everyday commands

```sh
C="docker compose -f selfhost/docker-compose.yml"
$C ps                       # status
$C logs -f api web          # logs
$C restart api              # after changing API settings
$C down                     # stop, keep data
$C down -v                  # stop and DELETE all data
```

## Building on a restricted network

- Behind a TLS-intercepting proxy, set `EXTRA_CA_FILE=/path/to/ca-bundle.crt`
  in `selfhost/.env`; the image builds trust it for downloads only.
- If GitHub release downloads or Tectonic's package relay
  (`relay.fullyjustified.net`) are blocked, `TECTONIC_BUILD=skip` builds the
  API without Tectonic. Everything else works, but resume PDFs can't be
  rendered.

## What's not included

- The browser extension is built and loaded separately (`extension/`). Point
  it at your API's public address (`API_PUBLIC_URL`).
- Job-alert emails use AWS SES (`SES_FROM_EMAIL`); off by default.

## Job listings

The `jobs` service fills the Jobs page by itself. Each time the stack starts
it scrapes the company job boards in `scraper/boards.csv` and imports what it
keeps into Postgres, then does it again every `JOBS_REFRESH_HOURS` (3 by
default) while the stack runs. There is no scheduled job anywhere else.

- The first round takes a while (thousands of boards, read politely). Jobs
  appear in batches as it goes. Follow it with
  `docker compose -f selfhost/docker-compose.yml logs -f jobs`.
- It reads each hiring system's public API over plain HTTP as
  `hireloop-scraper/0.1`, honours every robots.txt and paces each host. A
  board whose robots.txt disallows bots (all of SmartRecruiters') is skipped.
- Tailor's keywords for new postings come from the bundled Ollama only
  (`--profile local-llm`, model `JOBS_OLLAMA_MODEL`). Your `SCOUT_*` model
  is never used for this, and there is no hosted fallback: without Ollama
  the step is skipped and Tailor reads keywords when a student asks.
- `JOBS_REFRESH_HOURS=0` runs one round at start and stops. To refresh now,
  `docker compose -f selfhost/docker-compose.yml restart jobs`. To stop
  refreshing, `docker compose -f selfhost/docker-compose.yml stop jobs`.
- Offline, or to fill the page at once, load the snapshot bundled in the
  image instead (safe to re-run, it updates in place):

  ```sh
  docker compose -f selfhost/docker-compose.yml exec api .venv/bin/python -m app.scripts.import_jobs
  ```

## Credits and license

WorkIt is MIT-licensed; see `LICENSE` for the copyright notice, which must
stay with any copy.
