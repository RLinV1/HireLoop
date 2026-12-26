# Self-hosted Supabase for HireLoop

HireLoop uses three parts of Supabase: **Auth** (GoTrue: passwords, sessions,
the admin API), **Storage** (private buckets for resumes and photos) and
**Postgres** with Supabase's `auth` schema and pgvector. This folder runs
those three in Docker on your machine. Nothing talks to supabase.com.

Not included, because HireLoop does not use them: Studio, PostgREST,
Realtime, Edge Functions, imgproxy, Supavisor, analytics and Kong.

The services are in section 1 of `selfhost/docker-compose.yml`: `db`,
`auth`, `storage`, `supabase-buckets` (runs once to create the buckets),
`supabase` (a Caddy gateway that sends `/auth/v1` to `auth` and `/storage/v1`
to `storage`, and serves the email templates) and `mailpit`.
`selfhost/README.md` describes each.

## Keys

```sh
sh selfhost/supabase/generate-keys.sh        # writes selfhost/.env
```

The script needs `node` 18 or newer, or Docker (it runs `node:22-alpine` with
no network). It copies `selfhost/.env.example` to `selfhost/.env` and fills:

- `POSTGRES_PASSWORD` for `postgres` and the Auth and Storage roles.
- `JWT_KEYS`: an EC P-256 private key. Auth signs every access token with it
  (ES256) and publishes the public half at `/auth/v1/.well-known/jwks.json`.
  The API verifies against that and refuses HS256 tokens.
- `JWT_JWKS`: the public half, for Storage.
- `ANON_KEY` and `SERVICE_ROLE_KEY`: ES256 tokens for the `anon` and
  `service_role` roles.
- `JWT_SECRET`: required by Auth's config, and used by Storage for signed
  URLs. Auth accepts no HS256 token.
- `GMAIL_ENCRYPTION_KEY`: the Fernet key for users' stored Gmail secrets.
- `SITE_ACCOUNTS_KEY`: seals saved job-site passwords and users' own AI API
  keys. It is written once and never replaced, even by `--rotate-jwt`.

Run it again and it keeps every value already set. `--rotate-jwt` makes a new
signing key and new anon and service keys, which signs everyone out. Restart
the stack after it. **Never change `POSTGRES_PASSWORD` after the first
start.** It is applied only when the database volume is created
(`db/roles.sql`).

`selfhost/.env` is ignored by git. Keep the service key and every connection
string in `backend/` and the stack, never in the browser. Only the anon key
goes to the web app.

## What the app is given

Inside the Compose network, the API and `migrate` use
`SUPABASE_URL=http://supabase:8000` and a Postgres URL for `db:5432`. The web
app gets the same internal Supabase URL and the anon key. `SUPABASE_PUBLIC_URL`
is the gateway's address as a browser sees it.

The web app calls Supabase only from its server, never from the browser. Email
links point at the web app's `/auth/confirm`, not at Supabase.

**The issuer.** The API checks that a token's `iss` equals
`SUPABASE_URL + /auth/v1`. Auth writes `http://supabase:8000/auth/v1` there,
so the API must use exactly `SUPABASE_URL=http://supabase:8000`. To run the
API on the host instead, set `SUPABASE_JWT_ISSUER=http://localhost:54321/auth/v1`
in `selfhost/.env`, restart `auth` and give the API
`SUPABASE_URL=http://localhost:54321`.

From the host, the gateway is `http://localhost:54321` and Postgres is
`postgresql://postgres:<POSTGRES_PASSWORD>@localhost:54322/postgres`. Both
bind to 127.0.0.1 only.

## Migrations

The `migrate` service runs `alembic upgrade head` on every `up`, before the
API starts. The migrations create `vector` and `pg_trgm` in the `extensions`
schema, foreign keys to `auth.users`, and enable RLS on every table. From the
host:

```sh
cd backend
DIRECT_URL=postgresql://postgres:$POSTGRES_PASSWORD@localhost:54322/postgres uv run alembic upgrade head
```

Alembic is the only way to change the schema. Do not edit tables by hand.

## Email

Sign-up goes through the API. By default, the Compose stack creates the
account already confirmed. When `AUTH_AUTOCONFIRM=false`, the API asks Auth
to send a confirmation link that the user opens before signing in.

- **Default: Mailpit.** Every email lands at http://localhost:8025. Nothing
  leaves the machine.
- **Your own SMTP server:** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASS`, `SMTP_ADMIN_EMAIL` and `SMTP_SENDER_NAME` in `selfhost/.env`, then run
  `docker compose -f selfhost/docker-compose.yml up -d auth`.
- **No email:** set `SMTP_HOST=` and `AUTH_AUTOCONFIRM=true`. The API creates
  each account already confirmed. Password reset still needs email. To
  confirm one account by hand:
  `docker compose -f selfhost/docker-compose.yml exec db psql -U postgres -c "update auth.users set email_confirmed_at = now() where email = 'you@example.com'"`

`GOTRUE_MAILER_AUTOCONFIRM` does not help here. It applies to Auth's own
`/signup` endpoint, not to accounts made through the admin API, which is how
HireLoop signs people up. `AUTH_AUTOCONFIRM` is the API's own setting.

The templates in `gateway/email-templates/` link to
`SITE_URL/auth/confirm?token_hash=...` (`docs/auth.md`, "The public edge").
Auth fetches them from the gateway over HTTP, because GoTrue only takes
template URLs. This is separate from the API's job-alert email, which uses
AWS SES and is off while `SES_FROM_EMAIL` is empty.

## Google, LinkedIn and GitHub sign-in (optional)

Off by default. These are the only settings here that talk to a third party.
For each one, make an app with that provider, give it the redirect address
`<SUPABASE_PUBLIC_URL>/auth/v1/callback`, and set its three values in
`selfhost/.env` (see `docs/auth.md`):

| Provider | Where to make the app | Settings |
| --- | --- | --- |
| Google | Google Cloud console, Google Auth Platform, a Web application client | `GOOGLE_AUTH_ENABLED=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| LinkedIn | LinkedIn Developers, an app with "Sign In with LinkedIn using OpenID Connect" | `LINKEDIN_AUTH_ENABLED=true`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` |
| GitHub | GitHub, Settings, Developer settings, OAuth Apps | `GITHUB_AUTH_ENABLED=true`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` |

If other people can reach your instance, set `AUTH_AUTOCONFIRM=false` too.
Otherwise an email the provider has not verified counts as confirmed.

The sign-in pages draw a provider's button only when it is on. With all
three off, `/login` and `/signup` show only the email form. The web app learns this from Auth's public
`/auth/v1/settings`.

## Known limits

- **Signed Storage URLs.** The Supabase client signs links on
  `http://supabase:8000/...`, which no browser can open. The API rewrites
  every signed link to `SUPABASE_PUBLIC_URL`
  (`backend/app/services/public_urls.py`), and the web app does the same for
  OAuth starts (`frontend/src/lib/supabase/public-url.ts`). So
  `SUPABASE_PUBLIC_URL` must be an address your browser can reach.
- Auth's rate limits are set in `docker-compose.yml` (`GOTRUE_RATE_LIMIT_*`)
  and counted per client address. Every caller reaches Auth through the
  stack's gateway, so they all share one address.

## Stop and reset

```sh
docker compose -f selfhost/docker-compose.yml down       # keep data
docker compose -f selfhost/docker-compose.yml down -v    # delete the database and files
```
