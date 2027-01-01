# Self-hosting HireLoop

HireLoop is a self-hosted job search app. One Compose file runs all of it on
your own machine: the web app, the API, Postgres and the parts of Supabase
the app uses (Auth and Storage). Nothing is hosted for you and nothing
reports to anyone else (`NO-PHONE-HOME.md`).

## Requirements

- Linux, or macOS or Windows with Docker Desktop. You need **Docker Engine 24
  or newer with the Compose plugin** (`docker compose version`).
- About 4 GB of RAM and 10 GB of disk. A local model with Ollama adds 4 to
  8 GB of RAM and about 5 GB of disk.
- Internet access while you build (npm, PyPI, GitHub for Tectonic, Google
  Fonts) and for any model provider you pick.

## Quick start

```sh
git clone <this repository> hireloop && cd hireloop
sh selfhost/supabase/generate-keys.sh      # writes selfhost/.env with fresh secrets
# edit selfhost/.env: pick a model (below); everything else has a default
docker compose -f selfhost/docker-compose.yml up -d --build --wait
```

The first build takes several minutes. To skip it, use a release's own images
("Without building", below). Then open **http://localhost:3000**,
sign up with your email address, and sign in. Email confirmation is off
by default for the Compose stack.

Check it with `docker compose -f selfhost/docker-compose.yml ps` and
`curl http://localhost:8000/health/db`.

### Without building

Each release publishes its API and web images for Intel/AMD (`amd64`) and ARM
(`arm64`) computers. On a small server, download them instead of building:

```sh
git checkout "$(git describe --tags --abbrev=0 origin/main)"
docker compose -f selfhost/docker-compose.yml -f selfhost/docker-compose.release.yml up -d --wait
```

It needs Docker Compose 2.24.4 or newer. The images match the release you
checked out; `HIRELOOP_RELEASE=0.20.0` in `selfhost/.env` picks another one.
Give both `-f` files in every later command too, or Compose builds again.
Build instead when you change the code, when your network needs `EXTRA_CA_FILE`,
or on `main` between two releases. The first release with images is the one
after 0.19.0.

### Check the stack works

```sh
python3 selfhost/smoke_test.py
```

It needs only Python 3. It checks the API, the web app and Supabase Auth,
signs up a throwaway user, confirms it through Mailpit if required, signs in, calls a
few signed-in routes and the Claude connection (`/mcp`), then deletes the
user. If sign-in fails it deletes the user through the Supabase admin API
with `SERVICE_ROLE_KEY` from `.env` (never printed). It prints PASS or FAIL
for each check and exits 1 if any fail. Flags: `--api`, `--web`,
`--supabase`, `--mailpit` (URLs), `--env-file`, `--keep-user`, and
`--require-email-confirm`, which fails when the new user can sign in before
opening the emailed link (for a stack with `AUTH_AUTOCONFIRM=false`). Two
more need the internet: `--jobs-wait 600` waits for the
Jobs page to fill and checks its postings, and `--logos` reads a real
company's logo through the web app. CI runs it with both on every pull
request (`docs/ci.md`).

### Load some jobs

The `jobs` service fills the Jobs page by itself. Each time the stack starts
it scrapes the company job boards in `scraper/boards.csv` and imports what it
keeps, then does it again every `JOBS_REFRESH_HOURS` (3 by default) while the
stack runs. Between those rounds a small one runs every hour: it adds new jobs
from the public lists and from the boards that had a job in the last three
days (`JOBS_HOURLY=0` turns it off). Nothing else schedules it.

- A fresh stack's Jobs page fills within a minute from the job postings
  snapshot the HireLoop repo refreshes every 6 hours (downloaded from GitHub,
  else the copy in the image; `JOBS_SNAPSHOT=0` turns it off). Each round also
  adds that snapshot's Workday and iCIMS jobs your own scrape did not reach. Your own
  scrape then takes over: the first round takes a while (thousands of
  boards, read politely), and its jobs appear in batches. Follow it with
  `docker compose -f selfhost/docker-compose.yml logs -f jobs`.
- It reads each hiring system's public API as `hireloop-scraper/0.1`,
  honours every robots.txt and paces each host. A board whose robots.txt
  disallows bots (all of SmartRecruiters') is skipped.
- Tailor's keywords for new postings come from the bundled Ollama only
  (once Local AI is on, model `JOBS_OLLAMA_MODEL`), never your `SCOUT_*`
  model. Without Ollama the step is skipped, and Tailor reads keywords when
  you ask it to.
- `JOBS_REFRESH_HOURS=0` runs one round at start and stops. Refresh now with
  `docker compose -f selfhost/docker-compose.yml restart jobs`; stop
  refreshing with `stop jobs` in place of `restart jobs`.

You can also run a cycle yourself, or load the snapshot bundled in the image
by hand (for example on a stack that already has jobs):

```sh
C="docker compose -f selfhost/docker-compose.yml"
# One scrape cycle of the company job boards in the database:
$C exec api .venv/bin/python -m app.scripts.scrape_worker
# Or load the snapshot bundled in the image (safe to repeat, updates in place):
$C exec api .venv/bin/python -m app.scripts.import_jobs
```

The Jobs page shows only postings from the last two weeks. The snapshot
bundled in the image is older than that, so it fills the database but not the
page; the `jobs` service's download and its first round do. The first
`import_jobs` run after the two-week window came in closes most older
postings; when it refuses because it would close more than half, run it again
with `--allow-mass-close`.

`scrape_worker` takes `--dry-run`, `--full` and `--workers N`. How jobs flow from boards to the Jobs page: `docs/job-pipeline.md`.

## What each service does

| Service | What it does |
|---|---|
| `db` | Postgres 17 with Supabase's roles and schemas, pgvector and pg_trgm. Volume `db-data`. |
| `auth` | Supabase Auth (GoTrue). Signs ES256 access tokens. |
| `storage` | Supabase Storage on local disk. Holds resumes and photos. Volume `storage-data`. |
| `supabase-buckets` | Runs once: creates the storage buckets, then exits. |
| `supabase` | A Caddy gateway: `/auth/v1` goes to `auth`, `/storage/v1` to `storage`. |
| `mailpit` | Catches the emails Auth sends. Web UI on port 8025. |
| `migrate` | Runs once on every `up`: applies the database migrations, then exits. |
| `api` | The Python API (`backend/`). Also serves the Claude connection at `/mcp` and the extension's routes. |
| `web` | The Next.js app (`frontend/`). It calls the API from its server side. |
| `jobs` | Scrapes and imports job postings at start and every `JOBS_REFRESH_HOURS` (see "Load some jobs"). |
| `ollama` | The local model, off by default (see "A local model with Ollama"). |
| `alloy`, `prometheus`, `loki`, `grafana` | Optional monitoring, off by default (see "Monitoring"). |

Start order: `db`, then `auth`, then `migrate` and `storage`, then
`supabase-buckets` and `supabase`, then `api`, then `web`. Each waits until
the one before is healthy. If `migrate` fails, the API does not start. Read
`docker compose -f selfhost/docker-compose.yml logs migrate`.

All ports bind to 127.0.0.1, so nothing is reachable from other machines
until you add a reverse proxy.

| Host port | Service | Used by |
|---|---|---|
| 3000 | web app | you |
| 54321 | Supabase gateway | your browser: signed file links and OAuth |
| 8000 | API | the browser extension, Claude, debugging |
| 8025 | Mailpit | you, while you have no SMTP |
| 3001 | Grafana | you, with monitoring on |
| 54322 | Postgres | you: debugging and backups |

## Configuration

Every setting lives in `selfhost/.env`. `generate-keys.sh` creates it from
`selfhost/.env.example`, which explains each variable. Compose passes the
values to the containers. The repository's root `.env` is not used.

- After a change, run `docker compose -f selfhost/docker-compose.yml up -d`.
- The web app reads its settings when it starts, so no change here needs a
  new build.
- `generate-keys.sh` fills only the secrets and never overwrites one that is
  set. `--rotate-jwt` makes a new signing key and signs everyone out.
- Keep `selfhost/.env` private and back it up. Without it you cannot open the
  database or the saved sessions. Never change `POSTGRES_PASSWORD` after the
  first start: it only applies when the database volume is created.

## The AI model

Scout (the job assistant), Tailor and resume reading call one
OpenAI-compatible chat endpoint. Pick one option.

**A. Your own API key.** Prompts go to that provider. Example for Groq:

```sh
SCOUT_BASE_URL=https://api.groq.com/openai/v1
SCOUT_MODEL=openai/gpt-oss-120b
SCOUT_REASONING_EFFORT=low
SCOUT_API_KEY=<your key>
```

Any OpenAI-compatible provider works (OpenAI, Gemini, OpenRouter, a vLLM
server). Then run `docker compose -f selfhost/docker-compose.yml up -d api`.
For a fallback chain across providers, set `SCOUT_ENDPOINTS` (one line of
JSON; the format is in `.env.example` and `scout/CLAUDE.md`).

**B. A local model with Ollama.** Nothing leaves the machine. Leave the
`SCOUT_*` values empty. Qwen on the stack's own Ollama answers without
thinking first, which is faster; set `SCOUT_REASONING_EFFORT` (for example
`low`) to turn thinking on. Hosted models get no effort unless you set one,
because some, such as Gemini and GPT-5, reject `none`.

The `ollama` service doesn't start with the stack, because its image is several
GB. Turn it on by setting this line in `selfhost/.env`, then start it:

```sh
COMPOSE_PROFILES=local-ai
```

```sh
docker compose -f selfhost/docker-compose.yml up -d ollama
```

To run the monitoring too, write `COMPOSE_PROFILES=local-ai,observability`.
Without the line, the service still starts with the command above, but a later
`down` and `up` leaves it out. If you used Local AI before this became a choice,
set the line once.

Then open **Settings > AI Models** and press **Turn On Local AI**. Download a
model there with one click (about 3.4 GB for `qwen3.5:4b`), or from a terminal:

```sh
docker compose -f selfhost/docker-compose.yml exec ollama ollama pull qwen3.5:4b
```

Then open **Settings > AI Models** in the web app. It shows whether Ollama is
running, what is installed, and a recommended list by hardware (8 GB, 16 GB,
24 GB GPU or 32 GB Mac) with RAM and VRAM needs. **Download** pulls a model
into Ollama and **Use** switches every AI feature to it, with no restart
(`docs/ai-models.md`). On a machine with 16 GB or more, `qwen3.5:9b` is the
usual pick. It is better at tool calls. For a GPU, add the usual
`deploy.resources.reservations.devices` block to the `ollama` service in a
`docker-compose.override.yml`. To stop using it, remove `local-ai` from
`COMPOSE_PROFILES` and run
`docker compose -f selfhost/docker-compose.yml stop ollama`.

A local model reads an uploaded resume far slower than a hosted one. A
hosted model gets 10 to 40 seconds before the rule-based parser's reading is
saved instead; the stack's Ollama gets twelve times that (2 to 8 minutes),
enough for `qwen3.5:4b` on a laptop's CPU. Set `RESUME_MODEL_WAIT_SCALE` in
`selfhost/.env` to change it, higher for a bigger model on a CPU.

The `ollama` service gives a model 16,384 tokens (`OLLAMA_CONTEXT_LENGTH`).
Ollama's own default is 4,096 on a machine with less than 24 GB of graphics
memory, which cuts off a two-page resume's reading and a Tailor run. If you
run Ollama yourself (below, and `docs/ai-models.md`), set
`OLLAMA_CONTEXT_LENGTH=16384` for it too.

With no model reachable, the app still works. The AI features say they are
offline.

**Claude.** HireLoop runs an MCP server at `<API>/mcp`, so your own Claude
app (Desktop or Code) can read your profile and the questions the extension
sends with **Autofill with HireLoop AI**, and save answers and cover letters back. No
Anthropic API key is needed, and HireLoop calls no model for this. Claude
Code connects over HTTP with OAuth or a personal token; Claude Desktop
connects through a small stdio bridge started with `docker exec`. Setup:
`docs/claude-mcp.md`. Ollama or an API key stays the built-in option for
everything else.

**C. Each user's own API key.** In **Settings > AI Models > Your Own API
Key** a user can save an Anthropic or OpenAI key. It drafts only the
extension's written answers, on that user's own account, with no daily cap;
every other feature still uses the stack's model. Keys are sealed with
`SITE_ACCOUNTS_KEY`. Leave `HIRELOOP_HOSTED=false`: true is only for the
public live site and turns Local AI off for everyone (`docs/ai-models.md`).

## Email

Two separate systems send mail.

**Sign-up and password-reset mail goes through Auth (SMTP).**

- **Signup confirmation:** `AUTH_AUTOCONFIRM=true` lets new users sign in
  immediately. Set it to `false` in `selfhost/.env` to require a confirmation
  link, then run `docker compose -f selfhost/docker-compose.yml up -d api`.
- **Default: Mailpit.** Every email lands at http://localhost:8025. Nothing
  reaches a real inbox. This is fine for a single machine.
- **Your own SMTP server:** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASS`, `SMTP_ADMIN_EMAIL` and `SMTP_SENDER_NAME`, then run
  `up -d auth api`. The API uses the same server to tell people on the
  waitlist that they were approved.
- **No email:** set `SMTP_HOST=` and `AUTH_AUTOCONFIRM=true`, then
  `up -d auth api`. New accounts are confirmed as they are made. Password
  reset will not work. Use this only on a private machine, because anyone who
  can open the sign-up page can make an account.

**Rate limits.** The `auth` service sets Auth's own limits in
`docker-compose.yml` (`GOTRUE_RATE_LIMIT_*`): 20 emails per hour, 30 email-link
verifications, 150 token refreshes, 10 one-time-code and 10 SSO requests per
5 minutes per address. Everyone reaches Auth through the stack's gateway, so
they share one address: raise a value there if many people use one stack. The
API adds its own brakes on guessing, kept in the database (`backend/CLAUDE.md`, "Auth").
Auth has no limit on wrong passwords, so every password sign-in goes through
the API, which has one. Keep `/auth/v1/token` off the public internet.

**Job-alert mail from the API uses AWS SES through boto3.** It is off while
`SES_FROM_EMAIL` is empty, which is the default. Fill it in (and give the
API AWS credentials) only if you want alert emails. Details:
`selfhost/supabase/README.md`, "Email".

**Gmail notifications.** Each user can connect their own Gmail (an app
password, or OAuth through your own Google client) to get emails when an
application is submitted, needs their input or fails. The secret is stored
encrypted under `GMAIL_ENCRYPTION_KEY`, which `generate-keys.sh` writes; an
empty key turns it off. Setup: `docs/gmail-notifications.md`. With your
own Google client, users can also let HireLoop read their Gmail for suggested
stage changes and verification codes, both off by default
(`docs/email_tracker.md`).

## Running it on your own server (personal use)

You can run the stack on a home server or a VPS for yourself and people you
trust. Browsers need to reach the web app and the Supabase gateway, so put a
reverse proxy that handles HTTPS in front of both.

1. Give each a hostname, for example `jobs.example.com` and
   `supabase.example.com`.
2. Set in `selfhost/.env`:

   ```sh
   SITE_URL=https://jobs.example.com
   SUPABASE_PUBLIC_URL=https://supabase.example.com
   # only if the extension or Claude must reach the API from outside:
   API_PUBLIC_URL=https://api.example.com
   ```

   `SUPABASE_PUBLIC_URL` is what the API puts in front of file links (photos,
   resume downloads) and what Auth uses in its own links. It must be the
   gateway's address as your browser sees it. Leave `SUPABASE_JWT_ISSUER`
   unset.
3. Apply it: `docker compose -f selfhost/docker-compose.yml up -d --wait`.
4. Proxy to the local ports. With [Caddy](https://caddyserver.com), which
   gets certificates by itself:

   ```
   jobs.example.com {
       reverse_proxy 127.0.0.1:3000
   }
   supabase.example.com {
       # Only the Auth paths a browser opens itself (docs/auth.md,
       # "The public edge"); the rest of /auth/v1 stays inside the stack.
       @auth_public expression `{http.request.method} == "GET" && {http.request.uri.path} in ["/auth/v1/verify", "/auth/v1/authorize", "/auth/v1/health"]`
       @auth_callback expression `{http.request.method} in ["GET", "POST"] && {http.request.uri.path} == "/auth/v1/callback"`
       handle @auth_public {
           reverse_proxy 127.0.0.1:54321
       }
       handle @auth_callback {
           reverse_proxy 127.0.0.1:54321
       }
       handle /storage/v1/* {
           reverse_proxy 127.0.0.1:54321
       }
       handle {
           respond "Not found" 404
       }
   }
   api.example.com {
       reverse_proxy 127.0.0.1:8000
   }
   ```

   With nginx, use one `server` block per hostname with `proxy_pass`, the
   `Host` and `X-Forwarded-*` headers, and `client_max_body_size 10m;`. Set
   `proxy_set_header X-Forwarded-For $remote_addr;`, not
   `$proxy_add_x_forwarded_for`: the appended form lets a visitor pick the
   address that the waitlist's limits count. On
   the Supabase hostname, pass only `/storage/v1/` and the four Auth paths
   above (`location = /auth/v1/verify` and so on) and answer 404 for the
   rest. A proxy that passes all of `/auth/v1` lets anyone call sign-up and
   password sign-in directly, without the web app's bot check.
5. Set `AUTH_AUTOCONFIRM=false` and configure real SMTP for public signup. Keep Mailpit,
   Postgres and, unless you need it, the API off the internet. They bind to
   127.0.0.1 and your proxy should not forward them.
6. Optional Google sign-in: `selfhost/supabase/README.md`, "Google sign-in".

## Backups

Your data is in the Compose volumes `db-data` (accounts and everything else),
`storage-data` (uploaded resumes and photos) and `ollama-data` (models; skip
it). Back up `selfhost/.env` too. Volume names start with the Compose project
name: run `docker volume ls` to see them.

```sh
mkdir -p backups
C="docker compose -f selfhost/docker-compose.yml"
# Database, consistent while running:
$C exec -T db pg_dump -U postgres -Fc postgres > backups/db-$(date +%F).dump
# Files (replace <project> with the prefix from docker volume ls):
docker run --rm -v <project>_storage-data:/data:ro -v "$PWD/backups":/out alpine \
  tar czf /out/storage-$(date +%F).tgz -C /data .
cp selfhost/.env backups/env-$(date +%F)
```

To restore, start only `db` on a fresh install with the same `selfhost/.env`,
feed the dump to `pg_restore --clean --if-exists` through `$C exec -T db`,
untar the files into the `storage-data` volume, then run `$C up -d --wait`.

Backups hold your resumes and the whole database. Keep them private.

**Keep `SITE_ACCOUNTS_KEY` with the database backup.** The passwords the
extension makes for job sites (Workday, iCIMS...) and the Anthropic or OpenAI
API keys users save in Settings > AI Models are stored encrypted with it; a
database restored without the same key can't open them. The
`cp selfhost/.env` line above keeps it. `generate-keys.sh` never replaces
it, `--rotate-jwt` included.

## Upgrading

HireLoop has numbered releases (`v0.2.0`, ...). Each one is listed on the
repository's Releases page with what changed, and in `CHANGELOG.md`. To move to
the newest release:

```sh
# back up first
git fetch --tags
git checkout "$(git describe --tags --abbrev=0 origin/main)"   # or: git pull, for main
docker compose -f selfhost/docker-compose.yml up -d --build --wait
```

With the ready-made images ("Without building"), the last line is
`docker compose -f selfhost/docker-compose.yml -f selfhost/docker-compose.release.yml up -d --wait`.

Each release also attaches the Chrome extension zip
(`hireloop-extension-<version>.zip`); load the new one from the same release.

`migrate` applies new database migrations before the new API starts. Supabase
and Ollama image versions are pinned in `docker-compose.yml` and change only
with the repository (`OLLAMA_VERSION` in `.env` overrides Ollama's; the
comment above the `ollama` service says how to bump it).

## Everyday commands

```sh
C="docker compose -f selfhost/docker-compose.yml"
$C ps                       # status
$C logs -f api web          # logs
$C restart api              # after changing API settings
$C down                     # stop, keep data
$C down -v                  # stop and DELETE all data
```

## Monitoring

Set `COMPOSE_PROFILES=observability` in `selfhost/.env` to add Grafana with
request times, errors, container health and searchable logs. It is off by
default. How to turn it on and off, and what it needs:
`docs/observability.md`.

## Restricted networks

Behind a TLS-intercepting proxy, set `EXTRA_CA_FILE=/path/to/ca-bundle.crt`
in `selfhost/.env`, then rebuild (`up -d --build`). The CA is used for the
build and added to the api image's trust store, so the `jobs` service can read
company job boards. Without it, every board shows `unread: unreachable` in
`docker logs <project>-jobs-1`, because a robots.txt that cannot be reached
counts as "disallowed". If Tectonic's downloads are blocked, set
`TECTONIC_BUILD=skip`: everything works except rendering resume PDFs.

Unset, `EXTRA_CA_FILE` points at the empty `selfhost/no-extra-ca.pem`. That
file is committed on purpose (an exception to the `*.pem` rule in
`.gitignore`); without it the build fails with "failed to stat
selfhost/no-extra-ca.pem".

## The browser extension

The extension is built and loaded by hand, not by Compose. See
`extension/README.md`. It connects to the live site unless you press
**Settings** in its panel and enter your API address (`API_PUBLIC_URL`).

## Credits and license

HireLoop is MIT-licensed and built on the MIT-licensed code of WorkIt. See
`LICENSE`: its copyright notices must stay with every copy.
