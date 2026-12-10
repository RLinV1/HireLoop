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

The first build takes several minutes. Then open **http://localhost:3000**
and sign up. The confirmation email lands in Mailpit at
**http://localhost:8025**. Open the link there, then sign in.

Check it with `docker compose -f selfhost/docker-compose.yml ps` and
`curl http://localhost:8000/health/db`.

### Load some jobs

A fresh database has no job postings. HireLoop does **not** scrape on a
schedule yet. Scraping runs by hand, inside the `api` container:

```sh
C="docker compose -f selfhost/docker-compose.yml"
# One scrape cycle of the company job boards in the database:
$C exec api .venv/bin/python -m app.scripts.scrape_worker
# Or load the snapshot bundled in the image (safe to repeat, updates in place):
$C exec api .venv/bin/python -m app.scripts.import_jobs
```

`scrape_worker` takes `--dry-run`, `--full` and `--workers N`. A runner that
scrapes on start-up and on a timer inside the stack is planned. Until it
exists, run one of these when you want fresh jobs, or from your own cron job.
How jobs flow from boards to the Jobs page: `docs/job-pipeline.md`.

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
| `ollama` | Optional local model. Starts only with `--profile local-llm`. |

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
| 54322 | Postgres | you: debugging and backups |

## Configuration

Every setting lives in `selfhost/.env`. `generate-keys.sh` creates it from
`selfhost/.env.example`, which explains each variable. Compose passes the
values to the containers. The repository's root `.env` is not used.

- After a change, run `docker compose -f selfhost/docker-compose.yml up -d`.
- Values the web app is built with (`SITE_URL`, the keys, `TURNSTILE_SITE_KEY`,
  `BRANDFETCH_CLIENT_ID`, `EXTENSION_INSTALL_URL`) need `up -d --build`.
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
`SCOUT_*` values empty, start the `ollama` service and pull the model once
(about 3.5 GB):

```sh
docker compose -f selfhost/docker-compose.yml --profile local-llm up -d
docker compose -f selfhost/docker-compose.yml exec ollama ollama pull qwen3.5:4b
```

On a machine with 16 GB or more, use `qwen3.5:9b` and set
`SCOUT_MODEL=qwen3.5:9b`. It is better at tool calls. For a GPU, add the usual
`deploy.resources.reservations.devices` block to the `ollama` service in a
`docker-compose.override.yml`. Pass `--profile local-llm` to every later `up`,
or set `COMPOSE_PROFILES=local-llm`.

With no model reachable, the app still works. The AI features say they are
offline.

**Claude.** HireLoop also runs an MCP server at `<API_PUBLIC_URL>/mcp`. You
can add it to your own Claude app as a connector. Claude then writes
application answers with its own model, and HireLoop calls no model for
them. The API must be reachable from where Claude runs, so this needs
`API_PUBLIC_URL` to be an address Claude can open (a public HTTPS address,
for example). Ollama or an API key stays the built-in option for everything
else.

## Email

Two separate systems send mail.

**Sign-up and password-reset mail goes through Auth (SMTP).**

- **Default: Mailpit.** Every email lands at http://localhost:8025. Nothing
  reaches a real inbox. This is fine for a single machine.
- **Your own SMTP server:** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASS`, `SMTP_ADMIN_EMAIL` and `SMTP_SENDER_NAME`, then run
  `up -d auth`.
- **No email:** set `SMTP_HOST=` and `AUTH_AUTOCONFIRM=true`, then
  `up -d auth api`. New accounts are confirmed as they are made. Password
  reset will not work. Use this only on a private machine, because anyone who
  can open the sign-up page can make an account.

**Job-alert mail from the API uses AWS SES through boto3.** It is off while
`SES_FROM_EMAIL` is empty, which is the default. Fill it in (and give the
API AWS credentials) only if you want alert emails. Details:
`selfhost/supabase/README.md`, "Email".

**Gmail.** Reading a user's Gmail to track applications is not built. See
`docs/email_tracker.md`.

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
3. Rebuild: `docker compose -f selfhost/docker-compose.yml up -d --build --wait`.
4. Proxy to the local ports. With [Caddy](https://caddyserver.com), which
   gets certificates by itself:

   ```
   jobs.example.com {
       reverse_proxy 127.0.0.1:3000
   }
   supabase.example.com {
       reverse_proxy 127.0.0.1:54321
   }
   api.example.com {
       reverse_proxy 127.0.0.1:8000
   }
   ```

   With nginx, use one `server` block per hostname with `proxy_pass`, the
   `Host` and `X-Forwarded-*` headers, and `client_max_body_size 10m;`.
5. Use real SMTP, or accept that only you can confirm accounts. Keep Mailpit,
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

## Upgrading

```sh
# back up first
git pull
docker compose -f selfhost/docker-compose.yml up -d --build --wait
```

`migrate` applies new database migrations before the new API starts. Supabase
image versions are pinned in `docker-compose.yml` and change only with the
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

## Restricted networks

Behind a TLS-intercepting proxy, set `EXTRA_CA_FILE=/path/to/ca-bundle.crt`
in `selfhost/.env`. If Tectonic's downloads are blocked, set
`TECTONIC_BUILD=skip`: everything works except rendering resume PDFs.

## The browser extension

The extension is built and loaded by hand, not by Compose. See
`extension/README.md`. Point it at your API address (`API_PUBLIC_URL`).

## Credits and license

HireLoop is MIT-licensed and built on the MIT-licensed code of WorkIt. See
`LICENSE`: its copyright notices must stay with every copy.
