# Self-hosted Supabase for WorkIt

WorkIt uses three parts of Supabase: **Auth** (GoTrue: passwords, sessions,
the admin API), **Storage** (the `Resume`, `Avatar` and `ApplyEngine`
buckets) and **Postgres** with Supabase's `auth` schema and pgvector. This
folder runs exactly those, in Docker, on your machine. Nothing talks to
supabase.com or any other hosted service.

The services are in section 1 of `selfhost/docker-compose.yml`:

| service            | image                          | what it does |
|--------------------|--------------------------------|--------------|
| `db`               | `supabase/postgres`            | Postgres 17 with Supabase's roles and schemas, pgvector and pg_trgm. Volume `db-data`. |
| `auth`             | `supabase/gotrue`              | Supabase Auth. Signs ES256 access tokens. |
| `storage`          | `supabase/storage-api`         | Supabase Storage on local disk. Volume `storage-data`. |
| `supabase`         | `caddy`                        | The gateway, i.e. `SUPABASE_URL`: `/auth/v1/*` to auth, `/storage/v1/*` to storage. Also serves the email templates to auth. |
| `supabase-buckets` | `supabase/storage-api`         | One-shot: creates the three private buckets if missing, then exits. |
| `mailpit`          | `axllent/mailpit`              | Catches the emails auth sends (UI at http://localhost:8025). |

Not included, because WorkIt doesn't use them: Studio, PostgREST, Realtime,
Edge Functions, imgproxy, Supavisor, Logflare/analytics, Kong.

## First start

```sh
sh selfhost/supabase/generate-keys.sh                 # writes selfhost/.env
docker compose -f selfhost/docker-compose.yml up -d
```

`generate-keys.sh` needs `node` >= 18 or Docker (it runs `node:22-alpine`
with no network). It creates `selfhost/.env` from `selfhost/.env.example`
and fills in:

- `POSTGRES_PASSWORD`: for `postgres` and the auth/storage service roles.
- `JWT_KEYS`: an EC P-256 private JWK. Auth signs every access token with it
  (ES256) and publishes the public half at
  `/auth/v1/.well-known/jwks.json`, which is what the API verifies against
  (`backend/app/security.py`; the API refuses HS256).
- `JWT_JWKS`: the public half, for Storage.
- `ANON_KEY` / `SERVICE_ROLE_KEY`: ES256 JWTs for the `anon` and
  `service_role` roles, signed with `JWT_KEYS`.
- `JWT_SECRET`: required by Auth's config and used by Storage to sign its
  signed URLs. Not published, and Auth accepts no HS256 token (its only key
  is the EC one).

Re-running it keeps every value already in `.env`. `--rotate-jwt` makes a
new signing key and new anon/service keys (everyone is signed out; restart
the stack). Never change `POSTGRES_PASSWORD` after the first start: it is
only applied when the database volume is created (`db/roles.sql`).

`selfhost/.env` is git-ignored by the root `.gitignore` (`.env*`).

## What the app is given

Inside the compose network:

| service | variable | value |
|---------|----------|-------|
| api, migrate | `SUPABASE_URL` | `http://supabase:8000` |
| api | `SUPABASE_SERVICE_KEY` | `${SERVICE_ROLE_KEY}` |
| api, migrate | `DATABASE_URL`, `DIRECT_URL` | `postgresql://postgres:${POSTGRES_PASSWORD}@db:5432/postgres` |
| web | `NEXT_PUBLIC_SUPABASE_URL` | `http://supabase:8000` |
| web | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `${ANON_KEY}` |
| api, web | `SUPABASE_PUBLIC_URL` | `${SUPABASE_PUBLIC_URL}` (browser-facing links) |

The web app only calls Supabase from its server (Server Actions, route
handlers, `src/proxy.ts`), never from the browser, so it can use the
internal URL too. Email links go to `SITE_URL/auth/confirm`, not to Supabase.

**The issuer.** The API checks that a token's `iss` equals
`SUPABASE_URL + /auth/v1`. Auth writes `http://supabase:8000/auth/v1` there,
so the API must use exactly `SUPABASE_URL=http://supabase:8000`. To run the
API on the host instead, set `SUPABASE_JWT_ISSUER=http://localhost:54321/auth/v1`
in `.env`, restart `auth`, and give the API `SUPABASE_URL=http://localhost:54321`.

From the host (debugging, alembic, an API run with `uv run`):

- Supabase gateway: `http://localhost:54321` (`SUPABASE_HOST_PORT`)
- Postgres: `postgresql://postgres:<POSTGRES_PASSWORD>@localhost:54322/postgres` (`POSTGRES_HOST_PORT`)

Both are bound to 127.0.0.1 only.

## Migrations

The `migrate` service runs `alembic upgrade head` on every `up`, before the
API starts. The migrations run against `db` as `postgres`, as on a hosted
project: they create `vector` and `pg_trgm` in the `extensions` schema,
foreign keys to `auth.users`, and enable RLS on every table. From the host:

```sh
cd backend
DIRECT_URL=postgresql://postgres:$POSTGRES_PASSWORD@localhost:54322/postgres uv run alembic upgrade head
```

## Email

Signup goes through the API, which creates the user with the admin API and
then asks Auth to send the confirmation email. Password sign-in refuses an
unconfirmed email, so Auth has to be able to send mail somewhere:

- **Default: Mailpit.** Every email lands at http://localhost:8025; click
  the link there. Nothing reaches a real inbox and nothing leaves the
  machine.
- **Your own SMTP server:** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASS`, `SMTP_ADMIN_EMAIL` (the From address) in `.env` and run
  `docker compose up -d auth`.
- **No email:** `SMTP_HOST=` (empty) and `AUTH_AUTOCONFIRM=true`. The API
  then creates each account already confirmed (`email_confirm`) and asks for
  no email, so people sign in right after signing up (the "Check your inbox"
  page still shows; they can go straight to Sign In). Password resets still
  need email. Without `AUTH_AUTOCONFIRM`, new accounts stay unconfirmed;
  confirm one by hand:
  `docker compose -f selfhost/docker-compose.yml exec db psql -U postgres -c "update auth.users set email_confirmed_at = now() where email = 'you@example.com'"`

`GOTRUE_MAILER_AUTOCONFIRM` does not help: it applies to Auth's own
`/signup` endpoint, not to accounts made through the admin API, which is
how WorkIt signs people up. `AUTH_AUTOCONFIRM` is the API's equivalent.

The confirmation and reset emails use the templates in
`gateway/email-templates/`, linking to `SITE_URL/auth/confirm?token_hash=...`
as `docs/auth.md` ("Email templates") asks. Auth fetches them from the
gateway over HTTP, because GoTrue only takes template URLs.

## Google sign-in (optional)

Off by default; it is the one setting here that talks to a third party.
Set `GOOGLE_AUTH_ENABLED=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` in
`.env` (and the same client in the web app's `GOOGLE_CLIENT_ID` /
`GOOGLE_CLIENT_SECRET`, see `docs/auth.md`).

## Known limits

- **Signed Storage URLs.** supabase-py signs links on `SUPABASE_URL`
  (`http://supabase:8000/...`), which no browser can open, so the API
  rewrites the prefix of every signed link it hands out to
  `SUPABASE_PUBLIC_URL` (`backend/app/services/public_urls.py`), and the web
  app does the same for OAuth starts (`frontend/src/lib/supabase/public-url.ts`).
  `SUPABASE_PUBLIC_URL` must therefore be an address browsers can reach the
  gateway at: `http://localhost:54321` on one computer, your public
  gateway URL in production (`selfhost/README.md`).
- Rate limits are GoTrue's defaults, counted per client IP. All sign-ins
  reach Auth from the web container's IP, as they reach hosted Supabase from
  the web host's.

## Stop, reset

```sh
docker compose -f selfhost/docker-compose.yml down       # keep data
docker compose -f selfhost/docker-compose.yml down -v    # delete the database and files
```
