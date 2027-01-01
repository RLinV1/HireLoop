# CLAUDE.md — backend

The Python API of HireLoop (FastAPI, SQLAlchemy, Alembic). It loads on top of
the repo root's `../CLAUDE.md`. Read the nearest `CLAUDE.md` before you edit
a folder: `alembic/`, `app/routers/`, `app/models/`, `app/utils/`,
`app/services/matching/` and `app/services/resume_render/` each have one.

Most people run HireLoop themselves: the API runs on their own machine or in
the Compose stack (`../selfhost/README.md`). One shared live site runs the
same stack with `HIRELOOP_HOSTED=true` (`../infra/*/host/`), which turns Local
AI off. Nothing in this folder talks to a server run by the project.

## Where this folder sits

`backend/` is a whole Python project: its own `pyproject.toml`, lockfile and
`.venv`. It shares no code with `frontend/`; the two talk over HTTP. Two
sibling packages are installed into it as libraries:

- `../scout/` (`workit_scout`): the model layer. It has no database and no
  HTTP. The API hands it everything. Read `../scout/CLAUDE.md` before you
  change it.
- `../scraper/` (`workit_scraper`): the job-board readers. It uses only the
  standard library. `app/scraper/worker.py` calls its readers through
  `asyncio.to_thread` and publishes with `import_feed`.

The package names keep their old `workit` prefix. Leave them as they are.

## Commands

Always `uv run ...` from inside `backend/`. Add a dependency with `uv add`;
`pip install` writes nothing to `pyproject.toml` and the next `uv sync` undoes
it.

Check the lock for known advisories before a release:
`uv export --frozen --no-hashes --all-groups --no-emit-project | grep -v workit > /tmp/req.txt`,
then `uvx pip-audit -r /tmp/req.txt --no-deps --disable-pip`. `pypdf` is at 7.2
or newer for CVE-2026-150312 and held below 7.4.2 (`pyproject.toml`):
7.2.0 to 7.4.1 pass `tests/test_pdf_spaces.py`, 7.4.2 fails it (2026-12-22,
it changed the layout-mode text state `services/pdf_spaces.py` reads). Run
those tests and `tests/test_text_extraction.py` before raising the cap.

```
uv sync                                         install from the lock
uv run uvicorn app.main:app --reload            dev server on :8000
uv run pytest                                   tests (database tests need Postgres, below)
uv run pytest -n auto                           the same, one worker per core
uv run ruff check .                             lint
uv run alembic revision --autogenerate -m msg   write a migration
uv run alembic heads                            must print exactly one head
uv run alembic check                            fail if models lack a migration
uv run python -m app.scripts.import_jobs        feed.json into job_postings (--dry-run rolls back; --allow-mass-close when it refuses to close many)
uv run python -m app.scripts.scrape_worker      one scraper cycle (--dry-run, --full, --workers N)
uv run python -m app.scripts.job_refresh       the stack's `jobs` service: a cycle, old rows deleted (app/services/retention.py) and local-Ollama keywords now, then every JOBS_REFRESH_HOURS (--once for one round)
uv run python -m app.scripts.embed_banks        embed stale banks (--once); needs EMBEDDING_PROVIDER=ollama
uv run python -m app.scripts.send_job_alerts    the daily job-alert digest (--dry-run)
uv run python -m app.scripts.purge_old_data     delete rows past app/services/retention.py (--dry-run)
uv run python -m app.scripts.ats_eval           the ATS score's model pass on real Ollama models (--models a,b)
python3 scripts/fetch_tectonic.py               Tectonic and its cache into vendor/ (resume PDFs)
```

`app/scripts/` holds more one-off tools (reading scores, test sets, data
clean-ups). Each module's docstring says what it does and whether it writes.
`uv run alembic upgrade head` is not on this list on purpose; see "The
database".

Never run `alembic init` again. It overwrites `alembic/env.py` and its schema
filters.

## Settings

`app/config.py` holds almost every setting as a field on `Settings`. The
module docstring of each field says what breaks without it. A few switches
are read from the environment where they are used (`OLLAMA_URL` in
`services/local_models.py`, `COMPANY_LOGOS`, `ADDRESS_LOOKUP`, `JOBS_SNAPSHOT` and
`JOBS_SNAPSHOT_URL`, the `jobs` service's `JOBS_*`). Rules:

- **`.env` lives at the repo root.** `ENV_FILE` resolves it from `__file__`,
  not from the working directory, because uvicorn and alembic run from
  `backend/`. The root `.env.example` lists the keys. In Docker, Compose
  passes variables from `selfhost/.env` instead.
- **The app starts with no credentials.** `/health` works with no `.env`.
  Only `/health/db` and routes that read data need one. `GET /health` also
  answers `server_time` (Unix seconds), so a clock that drifted from the auth
  service can be measured with `app.scripts.clock_check`.
- **`METRICS_PORT`** (0, off): the port that serves request times to
  Prometheus or Google's agent (`app/metrics.py`). Never the API's own port,
  which is public on the live site, and never a label with an id in it
  (`../docs/observability.md`).
- **Core settings:** `DATABASE_URL` (the app), `DIRECT_URL` (Alembic only),
  `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_ANON_KEY`,
  `SUPABASE_PUBLIC_URL`, `WEB_URL`, `AUTH_AUTOCONFIRM`, `DB_POOL_SIZE`.
- **`SUPABASE_PUBLIC_URL`** is the Supabase address as a browser reaches it.
  In Compose the API reaches Supabase at `http://supabase:8000`, which no
  browser can open, so `app/services/public_urls.py` rewrites every signed
  Storage link (avatars, resumes) to this address.
- **The model:** `SCOUT_*` settings, read by `workit_scout` (below), and
  `OLLAMA_URL` (Ollama's own address for Settings > AI Models).
- **AI limits:** `AI_*` settings (below).
- **The live site:** `HIRELOOP_HOSTED` (off by default). On, the stack runs
  no model of its own: Local AI is refused and a draft with no saved key
  answers 409. Each user's own Anthropic or OpenAI key
  (`services/ai_keys.py`, sealed under `SITE_ACCOUNTS_KEY`) works either way,
  with `AI_KEY_ANTHROPIC_MODEL` and `AI_KEY_OPENAI_MODEL` picking the model
  (`../docs/ai-models.md`).
- **Admins:** `HIRELOOP_ADMINS` (the old name `WORKIT_ADMINS` still works), a comma-separated list of emails or account
  ids. These are the main admins (`deps.is_owner`): no one can revoke or
  delete them in the app. They alone make and revoke the other admins, whose
  mark is `applicant_profiles.is_admin`. `get_admin` lets both in; a route
  only a main admin may call uses `get_owner`. Admins other than the main one
  get the Users, Waitlist, Stats and Feedback routes (`routers/admin_accounts.py`,
  `routers/feedback.py`) and may
  delete users, never another admin. App health, fill and apply reports and
  the job-system switch take `get_owner`: reports hold people's emails and
  files. The daily caps skip main admins only. Fix
  report alert emails still go to `HIRELOOP_ADMINS` only.
- **The extension:** `MIN_EXTENSION_VERSION` (default `0.0.0`, refuses
  nothing).
- **Connector:** `CONNECTOR_API_URL` and `CONNECTOR_WEB_URL` (below).
- **Email:** `SES_FROM_EMAIL`, `AWS_REGION` (below).
- **Embeddings:** `EMBEDDING_PROVIDER` is `none` (default), `ollama` or
  `gemini`. With `none` nothing is embedded and nothing is called.
  `OLLAMA_EMBEDDING_URL` and `OLLAMA_EMBEDDING_MODEL` name the model.
- **`FORWARDED_ALLOW_IPS`**: the proxy hops whose X-Forwarded-For counts
  (addresses or networks, comma-separated; default `127.0.0.1`). Read from
  the environment by uvicorn and the API alike (Auth, "A client address").
- **`TURNSTILE_SECRET_KEY`** is optional. Empty skips the CAPTCHA check on
  signup. An empty value once blocked every signup; keep the skip.

## Layout

Layers, from the outside in. Keep them apart.

- **Routers** (`app/routers/`): the HTTP layer, one domain per file, each
  registered in `app/main.py`. Rules in `app/routers/CLAUDE.md`.
- **Schemas** (`app/schemas/`): Pydantic request and response shapes. They
  are separate from the SQLAlchemy models; never return a model directly.
- **Models** (`app/models/`): SQLAlchemy tables and the enums in `dto.py`.
  Rationale in `app/models/CLAUDE.md`. Alembic is the source of truth for the
  schema, not these files.
- **Queries** (`app/queries/`): the SQL a router runs. A route calls a query;
  it does not build one inline.
- **Services** (`app/services/`): logic with no HTTP. A service flushes and
  never commits; the router commits with the request's other writes.
- **Utils** (`app/utils/`): the resume parser (`app/utils/CLAUDE.md`).
- **Scraper** (`app/scraper/`): the scrape cycle (below).
- **Auto apply** (`app/auto_apply/`): the queue, the stages and the written
  answers for the browser extension. The applicant's Auto Apply choices
  (Submit for me, the experimental swipe deck) are
  `services/auto_apply_settings.py`; no row means the defaults (on, off).
  `enabled` (`agreed_at`) is the permission to run, off until the applicant
  agrees: without it `next_application` answers null and `/autofill/me` says
  Submit for me is off, so an extension installed before it stops too.
  `submit_without_review` is no longer a choice: it always equals `enabled`.
  `tick_terms` is no longer a choice: the API always answers true, and `/autofill/me` hands them to the extension as `auto_apply`.
- **Connector** (`app/connector/`): the MCP server (below).
- **Scripts** (`app/scripts/`): commands run by hand with
  `uv run python -m app.scripts.<name>`.
- **Data** (`data/`): `places.tsv` (from GeoNames; built by
  `scripts/build_geonames.py`), `zips.tsv` (US ZIP, city, state and county,
  also GeoNames; built by `scripts/build_zips.py`), `schools.tsv` and `fields_of_study.tsv`
  (built by `scripts/build_education.py`) and the committed
  `feed.json` snapshot. Never edit generated files by hand.

### Conventions

- **Routes are `async def`.** Blocking work goes through
  `asyncio.to_thread`. The Supabase Storage client is synchronous.
- **One session per request**, from `get_session` in `app/db.py`. A shared
  session shares a transaction.
- **Prefer SQLAlchemy Core for queries**, the ORM where object graphs help.
  Lazy loading fails in async code with `MissingGreenlet`; load
  relationships with `selectinload()`.
- **Not PostgREST.** Queries go to Postgres directly over asyncpg, because
  the job search needs `ltree` and trigram ranking. `supabase-py` is installed
  only for Storage and the Auth admin API (`get_supabase()` in `app/db.py`).
- **Comments explain why.** A non-obvious setting gets one sentence on what
  breaks without it.
- **A screen with live data shows an error when this API fails**, never a
  fixture that passes made-up rows off as real.
- **Check `ruff` after you remove an import.** Two branches that each pass
  alone can break `main` together. Merge `main`, then run
  `uv run ruff check .`.
- **App code imports only what `pyproject.toml` declares.** A package that
  arrives only with another (`httpx2`, which the OpenAI and Anthropic SDKs
  bring) can vanish in their next release and break the import of the module
  that names it. `services/ai_keys.py` once imported `httpx2` to catch its
  errors, which both SDKs already turn into their own `APIConnectionError`.
  Tests may still reach for such a package to build a stand-in transport.

### Invariants worth knowing

- **The experience bank is written only through `services/bank.py`.** It
  scopes ownership, checks duplicates and marks the bank's embedding stale.
  A route that writes `bank_*` rows itself leaves the recommender on an old
  embedding. Design: `../docs/resume.md`, `../docs/bank_by_resume.md`.
- **Each upload owns its entries and skills.** Uploads never merge
  (`../docs/adr/0004-each-upload-owns-its-entries.md`).
- **The recommender and Scout read the bank, never an uploaded resume.**
  An upload only feeds import.
- **A job's match score comes from `score_jobs`**, the same path
  everywhere (`app/services/matching/CLAUDE.md`).
- **A user reaches only the postings the Jobs page lists**
  (`services/postings.py`: `LISTED`, `listed`, `reachable`). A route that
  loads a posting by id alone skips this check; do not write one.
  A job the user added by hand is never listed. The Jobs page also shows only
  the last two weeks (`in_window()` in `app/queries/jobs/filters.py`,
  `RECENT_DAYS` in `app/scraper/constants.py`); `LISTED` itself has no date
  limit, so an older open job stays reachable by id.
- **One student never closes a shared job for everyone.** A batch tab's
  closed report (`POST .../finish`, outcome `closed`) skips that student's
  application and adds a `closed_reports` row; the posting closes only once
  `CLOSED_REPORTS` (2) different students have said so
  (`auto_apply/queries.py`, `close_posting`). Before this, any student with
  the job queued could hide it from every Jobs page.
- **A posting with `merged_into` was deleted as a duplicate by an admin.** Nothing may
  reopen, re-import or list it: a new writer of `job_postings` filters it out, and a lookup by
  link goes through `kept_job_by_link` (`queries/applications.py`). A new table that hangs on an
  application or names a job for a person joins `services/merge_jobs.py` as well as
  `same_application.py`, or Restore leaves its rows on the kept job.
- **Identity fields load through `services/identity.py`.** A resume header
  prints them as display; they never become model input there.
- **No identity data reaches a model.** Prompts get placeholders. Tests
  assert this; keep them (`../scout/CLAUDE.md`, Tests).
- **The ATS score's number comes from rules alone** (`services/ats_score.py`,
  `../docs/ats_score.md`). The model (`refine`, `services/ats_refine.py`)
  may read the posting's keywords and add suggestions, never set the score,
  and a refine that fails still answers 200 with the rules' report.
- **Missing skills across saved jobs read cached keywords only**
  (`services/missing_skills.py`, `../docs/ats_score.md`, "Across saved jobs").
  Never call a model there, and report a job with no current cache as unread.
- **A resume feature reads the built resume view.** Editor, Tailor, Fit and
  sending all go through it. Design: `../docs/resume.md`,
  `../docs/tailor_resume.md`, `../docs/cut_to_one_page.md`,
  `../docs/sent_resume.md`, `../docs/custom_sections.md`,
  `../docs/live_page.md`.
- **Only a send is a sent resume.** A download keeps nothing. A duplicate
  resume is refused with 409.
- **Resume reading is model first, parser behind it**
  (`../docs/adr/0006-ai-reads-every-upload-with-the-parser-behind-it.md`;
  `app/utils/CLAUDE.md`). A failed or capped model call saves the parser's
  reading. No 429 and no 503 from an upload.
- **Every reading adds a row to the reading log** (`resume_readings`), with
  counts and tokens, never the text.

`data/app-contract.json` is a copy of `shared/app-contract.json`, served at
`GET /app-contract` (`docs/app-parity.md`). Never edit the copy. A new
`?job_site=` or `?posted_within=` value goes in both `shared/` and the API;
`tests/test_app_contract.py` fails when they differ.

## The database

The app talks to Postgres through SQLAlchemy and asyncpg. In Compose that is
the `db` service (Supabase's Postgres image with pgvector). On a laptop it can
be any Postgres with `pgvector`, `ltree` and `pg_trgm` and a stub
`auth.users` table.

- **Two URLs, kept apart.** `DATABASE_URL` is for the app. `DIRECT_URL` is for
  Alembic only. With a pooler in front, DDL needs a direct session. Give
  both the same value when there is no pooler (Compose does). Put a password
  with `@`, `/`, `:` or `#` through URL-encoding, or the URL parses wrong and
  the error does not say why. `config.py` rewrites both to
  `postgresql+asyncpg://`.
- **Engine settings are not optional.** `app/db.py` uses `NullPool` unless
  `DB_POOL_SIZE` is set (the image sets 5). `statement_cache_size=0` and
  `prepared_statement_cache_size=0` go in `connect_args` (passed to
  `create_async_engine()` they raise `TypeError`), with a unique
  `prepared_statement_name_func`, so the API stays safe behind a transaction
  pooler. `hide_parameters=True` keeps values out of error text; debug with
  the SQL, do not turn it off.
- **Alembic is the single source of truth for the schema.** Every schema
  change is a migration. Never edit the schema by hand in a SQL console.
  `alembic/CLAUDE.md` has the rules and the offline check.
- **Claude and coding agents never run `uv run alembic upgrade head`**, nor
  `downgrade`, `stamp` or anything else that writes to a database. Write the
  migration, check it offline with `--sql`, and tell the user to apply it. On
  the Compose stack the `migrate` service applies migrations on every `up`.
- **Every new table enables RLS with no policies** (by hand in its
  migration). The API connects as the table owner and bypasses RLS, so a
  policy would be dead code that looks like a security control. Authorization
  is Python.
- **Every foreign key to `applicant_profiles` or `auth.users` cascades or sets
  null**, or deleting an account fails.
- **Vectors:** pass numeric lists straight to pgvector's distance methods.
  Never stringify an embedding (`app/routers/AGENTS.md`).
- **A query whose rows reach a response or a comparison has an ORDER BY.**
  Without one, Postgres returns rows in storage order, which an update, even
  a rolled-back one, can change. `built_resumes._choices_of` read choice rows
  unordered, so `test_a_choices_save_that_finds_no_row_is_refused_whole`
  failed now and then with the same rows in another order (2026-12-13).
- **Storage buckets** are made by the Compose `supabase-buckets` service
  (`../selfhost/supabase/create-buckets.mjs`), not by migrations. A new
  bucket is added there. A bucket keyed by the account (`<applicant_id>/...`)
  also joins `ACCOUNT_BUCKETS` in `routers/auth.py`, or deleting an account
  leaves its files behind.

## Auth

Supabase Auth (GoTrue) issues tokens. This API only verifies them and decides
what the account may do. It never hashes a password or signs a token. Read
`../docs/auth.md` before you change sign-up, sign-in, OAuth or token checks.

- **Signup goes through `POST /auth/signup`**, never `supabase.auth.signUp()`,
  so the account type lands in `app_metadata` (only the service-role key can
  write it). If a profile write fails, the route deletes the auth user it
  made.
- **Email confirmation.** Signup asks Auth to send the confirmation email.
  If that fails the route deletes the auth user and answers 502. With
  `AUTH_AUTOCONFIRM=true` (self-hosting with no mail server) the account is
  confirmed at once. Anyone who can reach the form then gets an account with
  an email they never proved, so leave it off where Auth can send mail.
- **Invite-only sign-up.** A new way to make an account calls
  `_require_invite` (`routers/auth.py`) first, or `SIGNUP_ALLOWED_EMAILS` has
  a hole (`docs/auth.md`). It lets in an email on that list or one approved on
  the waitlist. Keep the approval after the sign-up: signing up again is the
  only way to a second confirmation email. Deleting the
  account or changing its email drops it.
- **One place verifies a token:** `get_current_account` in `app/deps.py`. It
  reads `Authorization: Bearer` (never a cookie) and checks the signature
  against the Auth service's JWKS. Only ES256 and RS256 are accepted. The
  legacy shared HS256 secret is unsupported on purpose: it can mint tokens.
- **`applicant_profiles.last_seen_at`** is noted by `get_current_account`, at
  most once a minute per account, in its own session on a task the request
  never waits for: awaited, a request would hold one pooled connection while
  asking for a second, and a full pool would stall. The UPDATE keeps
  `updated_at` as it was, which other code reads as the profile's last edit.
  Only admins see it, and only as totals.
- **Token checks allow 60 seconds of clock difference** (`CLOCK_LEEWAY_S` in
  `app/security.py`) and log the cause of every rejection, never the token. A
  clock that runs behind the auth service refuses every new sign-in with a
  bare 401. Never set the leeway to 0. Tests: `tests/test_token_clock.py`.
- **Access decisions read the profile row and `app_metadata`**, never
  `user_metadata`, which the user can edit. `company_id` and onboarding
  state come from the row. The one exception is the editor's render route,
  which reads and writes nothing (`token_applicant`); never use that on a
  route that reads or writes.
- **Derive identity from the verified token**, never from a client-supplied
  `company_id`, `profile_id` or role. A path with an `applicant_id` is checked
  with `assert_applicant_owns` or `owned_applicant`.
- **The web server's proxy is not a security boundary.** This API is
  reachable without it, so every endpoint checks for itself.
- **"Allow new users to sign up" stays on** in the auth service, or first-time
  OAuth sign-in fails with `signup_disabled`.
- **Deleting an account is `DELETE /auth/me`.** It removes every file under
  `<applicant_id>/` in each bucket of `ACCOUNT_BUCKETS`, then the auth user,
  whose foreign keys cascade. Files go first because Storage has no cascade.
  Tests: `tests/test_delete_account.py`.
- **The website, the extension and the phone apps sign in through the API** (`routers/autofill.py`):
  `/autofill/session` proxies a password sign-in to Auth and `/autofill/session/logout`
  revokes the refresh token.
- **Brakes on guessing use `app/services/shared_limit.py`** (`SharedLimit`): a
  sliding window per key in the `limited_tries` table, so a restart keeps the
  count and every API process shares it. The key is stored as a hash, and a
  timer clears expired rows. In use: `/autofill/session` (5 failures per email
  per 15 minutes, 30 per client address; the web server names the browser in
  `x-workit-client-ip`), `PUT /applicants/{id}/gmail/app-password` (5 Gmail
  refusals per applicant per 10 minutes; each try logs in to Gmail from the
  server's address), Gmail code checks and password reveals. Count only real
  failures, never a 503: `begin()` counts the try or answers 429 before it is
  made, and `forgive()` takes it back when it was not refused (it worked, or
  never reached the other side). Counting after the answer lets tries sent at
  once all pass. `rate_limit.py` (`FailedAttempts`) is per process and resets
  on restart: only for public forms, never for a password or a code. Keep the
  per-address cap wide: callers behind one NAT share an address, and so does
  everyone behind a proxy that `FORWARDED_ALLOW_IPS` leaves out. Auth's own
  limits are set in `selfhost/docker-compose.yml`.
- **A client address comes from `app/client_address.py`**, never from a
  header read by hand. uvicorn rewrites `request.client` from
  X-Forwarded-For only for a peer in `FORWARDED_ALLOW_IPS`, taking the
  rightmost address no trusted hop added; the API reads the same variable
  (`Settings.forwarded_allow_ips`) to believe a hop's own header
  (`relayed_address`, the web server's `x-workit-client-ip`) only when the
  request came straight from a trusted hop. The image defaults to
  `127.0.0.1` (`../selfhost/api.Dockerfile`); Compose passes the hops in
  front of the API. Never `*`: uvicorn then takes the leftmost address, which
  the client writes itself, and until 2026-12-13 the image did exactly that.
  Never read `cf-connecting-ip` or X-Forwarded-For in a route: a proxy passes
  them on from the browser. Tests: `tests/test_client_address.py`.
- **Company accounts are gated.** Signup and OAuth completion answer 403 for
  `AccountType.COMPANY`.

## The model layer and AI limits

- **Every AI feature takes its model from `app/services/models.py`**, never
  builds its own. A feature asks for a size: `get_llm` (default chain: Scout,
  intake), `get_reading_llm` (the default chain with resume reading's own
  model from Settings > AI Models: every upload's reading), `get_large_llm` (Tailor, the editor assistant),
  `get_small_llm` (keyword extraction), and `get_search_llm`
  (`SCOUT_ENDPOINTS_SEARCH` alone, a model that can search the web; `None`
  when unset). Each is a FastAPI dependency, so a
  test swaps it. Each is built on first use, so the API starts with no model
  set up; a changed `.env` needs a restart.
- **The model is any OpenAI-compatible endpoint:** `SCOUT_BASE_URL`,
  `SCOUT_MODEL`, `SCOUT_API_KEY`, `SCOUT_REASONING_EFFORT`, or a fallback
  chain in `SCOUT_ENDPOINTS` (and `_LARGE`, `_SMALL`) as one line of JSON.
  The Compose default is the bundled Ollama (the `ollama` service, used once Local AI is on). Format
  and fallback rules: `../scout/CLAUDE.md`.
- **Local AI is off until a user turns it on** (`ai_settings.local_enabled`,
  `PUT /applicants/{id}/ai/local`, Raymond's call on 2026-12-12). Off,
  `local_models.apply()` drops every Ollama endpoint, an empty chain is
  `LLM.offline()` (every ask answers "offline" at once, so features fall
  back as when no model answers), and the `jobs` keyword step is skipped.
  `models._built` is cached by the switch too, so a change takes effect on
  the next request. A test that wants Ollama endpoints calls
  `local_models.set_enabled(True)` first.
- **The local model is one stack-wide setting** (`services/local_models.py`,
  table `ai_settings`, migration `a7c3e9f1b2d4`, `../docs/ai-models.md`).
  Settings > AI Models saves it; `models.py` puts it on every endpoint that
  is the stack's Ollama (`OLLAMA_URL`, else the chain's port-11434
  endpoint), so it takes effect on the next request with no restart. A
  hosted endpoint is never changed. The `jobs` service reads the same row
  unless `JOBS_OLLAMA_MODEL` is set. **A feature never hardcodes a model
  name**: to suggest one, read `local_models.RECOMMENDED` / `recommended_for`.
  The chosen model and download progress live in the one uvicorn worker's
  memory; more workers would each need a restart to see a change.
- **Daily caps** go through `app/services/usage.py`. A route calls `uses_left`
  before the model call (429 at 0) and `count_use` only after it succeeds, so
  a failed call costs nothing. `count_use` flushes and never commits; the
  router commits. Counts live in `ai_usage_counters`, never in memory (a
  restart would reset them). Check-then-count can overshoot by one under
  concurrent requests, on purpose. Days are UTC.
- **The limits are settings:** `AI_DAILY_POOL` (default 1000), a per-user cap
  `AI_<FEATURE>_CAP` and a pool share `AI_<FEATURE>_SHARE` for scout,
  intake, tailor, parsing, assistant, autofill and cover_letter (a letter the
  local model writes, `AI_COVER_LETTER_CAP` 5). On your own machine raise
  them as you like.
- **One failure message per route** comes from `services/ai_messages.py`
  (`AIMessages`). `tests/test_model_sizes.py` lists every route that asks for a
  model; update it when you add one.
- **Never test what a prompt says.** Test behaviour: what a reply saves,
  counts or refuses. Tests that no identity data reaches the model stay.
- **The browser extension drafts through `POST /autofill/draft`**, one use per
  written question (a draft from the user's own API key is not counted), with
  a prompt that forbids invented facts. Fence tags in
  untrusted page text are made inert; keep that.

**Text a local model writes as the applicant is checked in code**
(`app/auto_apply/truth.py`): a cover letter's body and a contact note carry
their unsupported claims to the screen. A small model invented numbers and
work; a new writer of this kind runs the same check (`docs/cover_letters.md`).

## Scraping jobs

The Jobs page feeds on job postings read from company job boards. The
catalog of boards is `../scraper/boards.csv`.

- **`app/scripts/scrape_worker.py` runs one cycle** over `app/scraper/`. Phase
  1 reads each board's listing, keeps the titles that `classify` accepts and
  that `shortlist.recent` dates inside the two-week window, and publishes
  through `import_feed`. Phase 2
  fetches description pages for postings that lack the current
  `description_version` (capped per cycle, retried up to 3 times). A
  description is enrichment; it never filters a posting out. The newest
  postings are read first. A date after now is no date (`parse_posted_at`),
  and a list location that names only a work style ("In-Office", "Hybrid")
  is no place: `job_to_listing` keeps the style and drops the location. The page's
  posting date fills a missing one (it can then age a posting out of the window), and
  its places fill an empty location. A page read once is not read again, so
  **a listing that states nothing never clears what is stored** (`_upsert` in
  `import_jobs.py`): most page-reading systems' lists carry no description,
  facts, date or place, and writing NULL lost them at each change of a board's
  list. A listing with no description still updates a fact it does state (a
  list's work style, a feed's level from the title); one with a description
  replaces every fact, so a removed one is cleared. A new page column joins
  `_PAGE_COLUMNS` there.
- **Reader and writer split.** A few async readers pull boards from a queue
  (no database), and one writer batches results into transactions. A cycle
  lease (`scraper_cycle_leases`) keeps two cycles from running at once; a
  second one exits with `lease_held`.
- **Unchanged boards are skipped** by a content fingerprint; quiet boards
  (never produced a kept posting) are read on a stagger. `--full` bypasses
  both.
- **Closure.** A posting stale on every enabled board for two complete reads
  and supported by no other board is closed (`gone_from_board`). A surge
  guard refuses mass closures (`tests/test_closures.py`). Cast a fraction
  bound into SQL (`CAST(:share AS double precision)`): beside a `count(*)`
  Postgres reads a bare `:share` as a bigint, so 0.5 became 0 and the guard
  refused every closure. A Workday board is
  read only through the two-week window, so a Workday posting with no date, or
  older than the window at the board's last read, is left open: a later
  removal of one is never seen. The Jobs page hides it by date; an undated one
  it dates by import, so that one can stay up to 14 days. Every complete read,
  unchanged ones too, upserts the board's own list into `job_sources`; only
  the import is skipped. "Unchanged" means the same ids **and apply links**:
  on ids alone a moved link closed the posting and imported nothing. Never
  mark a source seen from anything but that list: touching every source kept a
  removed posting open for good, and touching those of the last read closed
  open ones. A board read once supports what it listed (`prior_read_at IS
  NULL`), so a posting that moves there stays open.
- **"No such board" is logged as the error of a `done` task.** A second one counts
  as a complete read, so `last_read_at` alone cannot say a board is read: Scrape
  Health (`queries/scrape_health.py`, `NOT_READ`) looks at the newest answer too.
- **A board left for later** (its lane's `budget_s` is spent, or Workday keeps
  refusing) is counted as `boards_deferred` and writes nothing, and a refused
  description is not stamped, so neither counts against it.
- **The catalog sync upserts in batches** (`SYNC_BATCH`): asyncpg takes 32,767
  bind parameters per statement, and a board is 8. One insert of the whole
  catalog failed once the catalog passed 4,095 boards.
  **The catalog decides what is read**: `sync_catalog_diff` returns only boards
  `boards.csv` names (a dropped one keeps its row, with `enabled` off until the catalog names it again), and a renamed board loses its
  fingerprint, so its stored jobs take the new name at its next read.
- **`import_jobs.py` reads `feed.json`** (the scraper's output, or the
  committed `data/feed.json` snapshot; `SCRAPER_FEED` overrides) as data and
  imports none of the scraper's code. `feed.json` must validate against
  `app/schemas/jobs.py`; refresh the snapshot in the same change as any
  schema change.
- **`job_postings.form_url` is the form a feed row names** (iCIMS behind a
  company's careers site), nullable, never a match key. `FORM_URL` in
  `queries/jobs/filters.py` uses it only when its host is a supported hiring
  system, and `posting_for_page` matches a page on it to its posting.
- **Description and salary columns are non-null.** Clearing one aborts the
  whole batch; keep the stored value when a page has none.
- Design: `../docs/job-pipeline.md`, `../scraper/CLAUDE.md`.

**Simplify's, SpeedyApply's, coawp's, CareerKernel's and Jobright's lists** (`app/scraper/lists.py`, reader
`../scraper/workit_scraper/lists.py`) add the software postings those public
GitHub lists name, after each round's board cycle, with
`job_postings.source` set (migrations `a7c3e9f1b250`, `b4d9e2a7f613`, `d7b3f0c8a915`). A board's job always
wins (same link, posting number, or company, title and place by
`app/scraper/same_job.py`: a new noise word there needs a pair of real titles in
`tests/test_same_job.py`, since a wrong match puts a wrong apply link on a job).
A saved Jobright job takes the link of the one other copy that fits and keeps its id
(`_take_links`).
Two copies people already work with become one application (`join_copies`): move an application only through
`services/same_application.py`, since `application_events`, `sent_applications` and `written_answers` hang on
(applicant, job) with no cascade on update. A new table that hangs on an application or names a job for a
person joins that file, or its rows are deleted with the emptied copy.
**One job on two of a company's boards** (`app/scraper/board_copies.py`) joins after each
round's boards, through `merge_jobs` with no admin (`job_merges.admin_id` null), so an admin can
Restore it. Its rules are pure and load without the database (`scripts/measure_copies.py`
runs them on a feed file); read every join it prints before changing a rule, since a wrong
join hides a real job. `posting_key` lives in `same_job.py` for that reason.
**Several openings of one job on one board** (same company, `board_of`, title and place by
`same_job.norm`) are never joined: each is a posting someone applies to. GET /jobs and GET
/jobs/recommended name them on each other (`openings`, `openings_total`:
`queries/jobs/openings.py`, #729) under the page's own filters, and the Jobs page draws them as
one card. The page still pages and counts postings, so Load More's offset and `/jobs/count`
hold. It is one more query per page, narrowed by company and lowered title.
A SmartRecruiters form (`/oneclick-ui/`) names no posting number, so it was tracked beside its own job.
`services/form_copies.py` merges it into the one listed job of that company and title the same person tracks,
when it is added and once a round. Never join on the title alone: a city posts many jobs with one title.
A Jobright job its company's board lists moves to the employer's link and
becomes the board's: `run_cycle(seen=...)` hands `refresh_lists` what the boards
listed this round, since no table keeps a dropped title, and only for a company
whose boards were all read (one unread board could hold the real posting).
A posting that names another town never fits (`Places.other_town`): the resolver
knows only the state of a small town, so Roma, TX once agreed with Port Lavaca, TX.
Stored jobs move sooner: `_writer` calls `link_employers` after each batch, on its own
connection, so it never races a board import. Only a list read whole
closes its own jobs; `import_feed`'s close step never touches a job with a
source, and a board import that finds the same link clears the source.
`JOBS_LISTS=0` turns it off. Rules and why: the module docstring.
Then `describe_lists` (`app/scraper/descriptions.py`) reads the posting behind up to
300 list jobs with no description, and 300 more on Workday (it refuses most, which
must not crowd out the rest), one page each, where the link names a posting
on a hiring system the scraper reads (`providers/urls.py` `posting`) and robots.txt
allows it. **A list's job may state no level** (`experience_level` NULL): CareerKernel's
full-time list mixes levels, so `shortlist.level` reads the title, then the page
read fills a level its description states. Never default one to `new_grad`: that
marks a senior job as entry level.
The list keeps its say on title, job type, start term and a level it states: an
internship whose title never says "intern" would turn into a full-time job.

**Address suggestions** (`services/address_list.py`, `POST /places/address`):
each Address box on My Profile offers only what fits the others, ZIP first,
and a pick fills the others in. It is a POST so a home address never reaches a
URL or an access log; keep it one, and never log the Census request (httpx logs
URLs at INFO). `ADDRESS_LOOKUP=0` stops the street lookup.

**Company logos** (migration `e4b7c2a9d1f3`, `COMPANY_LOGOS=0` turns them
off). The cycle reads a board's own page for its logo once, the first time it
keeps a job (`worker.read_board_logo` over `workit_scraper.logos.fetch`), keeps
the answer on the schedule (`logo_url`, `website`, `logo_read_at`) and gives it
to the board's jobs, older ones too. Only an uploaded image is stored as
`company_logo_url`; a Google favicon link never is. A job with no upload gets
its website's icon from `GET /company-logos/{domain}`
(`services/company_logos.py`, table `company_logos`): read once from the
company's own site, re-read after 30 days (7 for a miss), only for a domain a
posting names, only from public addresses (each request sent to the address
checked, against DNS rebinding), images checked by their bytes. **A site not
reached is not a miss**: a timeout, network error, 5xx or unreadable
robots.txt raises `Unreachable`, stores nothing, answers 404 `no-store`, and is
tried again after `RETRY_S` (15 minutes). Storing those as misses kept cards on
initials for a week after one slow first load (2026-12-12).
**No home page, try www** (2026-12-17): when neither the bare domain nor `www.`
gives a home page (oracle.com and keysight.com: 403, and the bare domain's
robots.txt redirects to www, a cross-origin redirect the reader refuses),
`fetch_icon` also tries `/favicon.ico` on `www.<domain>`, with that host's own
robots.txt. Never get around a 403 (a site that blocks its icon too, like
gdmissionsystems.com behind a WAF challenge, stays on initials). A miss stored
before `WWW_ICON_FROM` counts as stale.
Before this the Jobs page had no logos at all: the worker wrote `logo_url` and
`company_domain` as None, and the inherited fallbacks were Brandfetch (needs a
client ID) and Google.

The cycle alone left most jobs bare: it skips resting boards for days, and the
lists' jobs name no logo. So each round ends with `app/scraper/logo_backfill.py`,
which fills every open job with neither column from the board that lists it or
that its apply link names (up to 300 board pages a round), then the employer's
own site, then another job of the same company. **An import never writes None
over a stored logo** (`import_jobs._LOGO_COLUMNS` are coalesced): the lists
re-import their jobs every round with no logo, which wiped the backfill and
cleared each job's embedding.

**The stack runs the cycle itself.** The Compose `jobs` service runs
`app/scripts/job_refresh.py`: one round when the stack starts, then one every
`JOBS_REFRESH_HOURS` (3 by default; `0` runs one round, then idles until
stopped). A round is
one worker cycle, then Tailor's keywords for up to `JOBS_KEYWORDS_PER_ROUND`
new postings from the local Ollama only (`JOBS_OLLAMA_URL`,
`JOBS_OLLAMA_MODEL`). It never uses `SCOUT_*` and has no hosted fallback:
with no Ollama the keyword step is skipped. Every read honours robots.txt (`../scraper/CLAUDE.md`). A robots.txt
that cannot be fetched counts as "disallowed" (RFC 9309), so with no HTTPS
access (a TLS-intercepting proxy whose CA the image lacks) every board logs
`unread: unreachable` and the round ends with `boards_ok` 0; the loop then logs
a warning naming `EXTRA_CA_FILE`. `selfhost/api.Dockerfile` adds that CA to the
image's trust store at build, so the running `jobs` and `api` containers trust it.

**Between full rounds a small one runs every hour** (`small_round`,
`run_cycle(small=True)`; `JOBS_HOURLY=0` turns it off; `../docs/job-pipeline.md`).
It must never write a board's read state (`last_read_at`, `prior_read_at`,
`missing_at`, `consecutive_failures`, `rest_until`, the fingerprint columns):
hourly reads that counted would close a board's jobs after one hour of an
outage. A new column of that kind joins the list. Its unread boards are task rows whose error
starts `hourly round: `; Scrape Health shows them as one message and every other
failure count leaves them out.

**The snapshot seeds an empty stack** (`app/scraper/snapshot.py`). The Scrape
jobs workflow publishes `feed.json.gz` on the `job-postings` branch every 6
hours (`../scraper/CLAUDE.md`, The snapshot workflow), after
`app.scripts.check_feed`; `parse_feed` reads it gzipped or plain. Before its first round, `job_refresh`
imports it when the database holds no scraped board job: the newest copy from
`JOBS_SNAPSHOT_URL` (GitHub), else the image's. `JOBS_SNAPSHOT=0` turns it off.
Seeded rows are plain board jobs (source NULL), imported with
`close_missing=False`; a board read claims each it lists by writing its
`job_sources` row. Each round's `sweep` closes, as `unknown`, a published
board job with no `job_sources` row and no update in two days (a
`myworkdayjobs.com` one: `RECENT_DAYS`), but only once
some board has two complete reads, so an offline stack keeps its snapshot.
Seeding is skipped on any stack with scraped jobs, so an old snapshot never
overwrites newer reads.

## Email

`app/services/email.py` is the one place that knows how mail is sent, so a
provider swap changes one file. `send_email(to, subject, html)` never raises:
it logs and returns `False` when email is off or the send fails. The daily
job-alert digest (`services/job_alerts.py`, `scripts/send_job_alerts.py`)
writes the in-app notification first, then tries the email, so a failed
email loses nothing. A user opts in with `job_alerts_enabled` (default off).
Its matches pass the same Job Preferences filters as Home's
(`preferred_filters` in `routers/jobs.py`): it once emailed jobs the user had
filtered out.

- **A followed company's new jobs** (`services/company_follows.py`) are told
  once a round by the `jobs` service (`scripts/job_refresh.py`): always in the
  bell (Unfollow is its off switch), by email when `job_alerts_enabled` is on.
  - Only told jobs are recorded. A job that doesn't fit is checked again each
    round while it is on the Jobs page, because the page read fills workplace,
    pay, visa and place rounds later. So after the user changes their
    preferences, jobs posted since the follow that now fit are told.
  - New: the row is newer than the follow and the board's date is not more
    than a day older than it.
  - An undated job waits for its page to be read. Still undated, it is told
    only if every board listing it first saw it after that board's first read
    (the oldest `job_sources.first_seen_at` of the schedule). With no board
    row (a list, the snapshot) it stays silent.
  - A copy (same company as `scraper/same_job.py` joins them, title and place)
    silences a job only if the copy predates the follow or was told, so a list
    copy that a board copy replaces before anyone heard of it is no block. One
    round tells one of several copies. A second opening with an older one's
    exact title and place is silent.
  - `find_copies` groups stored rows by company and title words, which any two
    copies share; comparing every pair took 18 s for 1,000 new against 10,000.
  - A new scrape entry point that should notify calls `notify_followers`.
- **Escape what a posting sent.** Every email builder passes text it did not
  write (a posting's title, company, logo address, tags) through
  `html.escape`, and an image address must be `https://`. The job-alert
  digest put a job board's markup straight into the email until 2026-12-12.

- **Email is off by default.** With nothing configured, `send_email` returns
  `False`. Sign-up mail comes from the auth service (Mailpit in Compose, or
  the SMTP server the user sets in `selfhost/.env`).
- **Links in a notice or alert** must point at `WEB_URL`
  (`services/notices.py`, `check_link`).
- **Still open:** `send_email` still calls AWS SES through `boto3`
  (`SES_FROM_EMAIL`, `AWS_REGION`). A self-hoster expects optional SMTP
  instead. Replace the body of `send_email` and its settings; no caller
  changes. Update `tests/test_email.py` and `tests/conftest.py`, which
  still set an SES sender.
- **Google Calendar** (`../docs/google-calendar.md`; `routers/google_calendar.py`
  over `services/google_calendar.py`, table `calendar_connections`, migration
  `d4a8c1e7f352`). A timer compares and sends; no route that changes a date
  calls Google. Never revoke a Google token while the other connection (Gmail or
  Calendar) uses the same account: Google ends both. Off unless
  `GOOGLE_CALENDAR_ENABLED=true`.
- **Gmail notifications** (`../docs/gmail-notifications.md`;
  `routers/gmail.py` over `services/gmail.py`, table `gmail_connections`,
  migration `b3e9d1f04a27`). Each applicant connects their own Gmail (an app
  password over `smtp.gmail.com:465`, or OAuth with `gmail.send` only through
  the self-hoster's own Google client) and gets emails from it to it when an
  application is submitted, fails (`POST .../finish`) or moves into
  `needs_you` (`PUT .../fill`).
  - **The secret is stored only as a Fernet token under
    `GMAIL_ENCRYPTION_KEY`.** No schema carries it out. Failures log the
    exception's class, never its text or the secret. An empty key turns the
    feature off.
  - **A send never fails its caller.** Routes add `gmail.notify_job` as a
    background task, which opens its own session and records `last_error`
    instead of raising.
  - **The OAuth callback always lands back on Settings.** Network errors,
    non-JSON replies and a bad `id_token` become `GmailRefused` with fixed
    text; anything else is caught last and logged by class name. The
    `id_token` is read unsigned (it comes straight from Google over TLS) but
    its `aud` must be our client id and `iss` Google. State lives 5 minutes.
  - **With `NOTICE_FROM_EMAIL` and `SMTP_HOST` set, `notify` sends through the
    server's own mail instead** (`_notify_from_server`), reads the switches from
    the profile and never asks Google for `gmail.send`. It counts each email
    against `SERVER_NOTICE_DAILY_CAP`: sign-up mail shares that service, so
    running it out would stop new sign-ups.
  - Otherwise it talks to Google only. Tests (`tests/test_gmail.py`) fake SMTP and
    HTTP, so nothing reaches Google.
- **Reading Gmail** is built for suggested stage changes
  (`services/gmail_reading.py`) and verification codes
  (`services/gmail_codes.py`), each behind its own switch
  (`../docs/email_tracker.md`). The Inbox is not built and stays hidden behind
  `INBOX_LIVE` in the web app.

## The connector (MCP server)

`app/connector/` is an MCP server inside this API, at `<CONNECTOR_API_URL>/mcp`,
with OAuth endpoints, so the user's own Claude app can connect and write
applications for them. The consent page is in the web app
(`<CONNECTOR_WEB_URL>/connect/claude`).

- **Claude is the user's, not ours.** The connector calls no model. A
  question that needs writing is answered by the user's Claude through the
  connector, or by the user's paste on the Written Answers page, or through
  `/autofill/draft` by the user's own API key first, then the stack's model
  (Ollama or the configured endpoint) where the site runs one.
- **`CONNECTOR_API_URL` and `CONNECTOR_WEB_URL`** must be addresses the user's
  Claude app can reach. `tests/conftest.py` pins both to the defaults so a
  `.env` on other ports does not break the tests.
- **`CONNECTOR_LOOPBACK_REDIRECTS`** is off by default. Turn it on only to
  let Claude Code register a loopback redirect on your own machine; any
  local program could listen there.
- **`CONNECTOR_CHAT_CAP`** (default 5) is how many applications one chat
  writes before it asks for a new chat.
- **HireLoop's MCP tools are `connector/hireloop.py`** (`../docs/claude-mcp.md`):
  `get_my_profile`, `get_pending_questions`, `save_question_answers`,
  `save_cover_letter` and the "Answer my HireLoop questions" prompt. The
  server offers only these unless `CONNECTOR_LEGACY_TOOLS` is set (the test
  suite sets it, `tests/conftest.py`); the inherited batch-apply tools read a
  queue no HireLoop part fills.
- **Rules Claude must follow go in a tool's answer, not only in a prompt.** A
  user types the phrase in a chat, which never loads an MCP prompt, so the
  writing rules (`RULES`) are also `get_pending_questions`' `instructions`.
- **Clean AI text with `services/plain_text.plain`** before saving it, and
  text copied from a page with `visible` before a model reads it through the
  connector. Its patterns must stay linear (`tests/test_plain_text.py` times
  them on hostile text).
- **A tool name must not repeat a legacy one.** The SDK keeps the first tool
  registered under a name: a HireLoop `save_answers` once shadowed the legacy
  one and broke 41 tests.
- **Cover letters** (`../docs/cover_letters.md`, table `cover_letters`,
  `routers/cover_letters.py`, `services/letter_writer.py`). A letter is made
  by upload, by the user, by the local model (`generate`, writer `local`) or
  by the user's Claude: writer `claude` leaves a `claude_requests` row with no
  questions and a `pending` letter, and `save_cover_letter` fills that letter
  (one letter per request, `cover_letters_claude_request_key`). A route that
  makes a request for Claude must also make its letter, or Claude's answer
  lands only on the form; deleting a pending letter deletes its request, or
  Claude's save would make a ghost. Uploads keep `text_hash` (an edit never
  changes it); at most 20 uploads, one default letter
  (`cover_letters_one_default`): clear the old default first, and leave its
  `updated_at` alone (`queries.clear_default`). PDF goes through the resume
  renderer's Tectonic and is a 501 without it. The model sees placeholders;
  `fill_placeholders` puts the user's own details back into the saved letter.
  The local model writes only the body (300-400 words, `cover_letters.WORDS`,
  asked once more under `SHORT`, or a user's `max_words` limit); `framed` adds the header, date, "Dear Hiring
  Manager," and "Sincerely," with the name, so never ask the model for them.
- **The extension's Claude path.** When Claude is the writer, a fill hands
  over all the form's empty written questions, and a press of **Autofill with
  HireLoop AI** that one question, through
  `routers/claude_requests.py` (table `claude_requests`); Claude's saves land
  on that row, and the page reads them back by polling.
- **Drafts are cleaned on the server.** `routers/autofill.py` `draft` runs the
  model's answer through `services/autofill.split_missing`: a small model
  often ends a draft with a "missing: ..." line, which moves out of the
  answer into `missing`, so the applicant never gets it in the box. Messages
  to the extension call the model "HireLoop AI" (`AI` in the router); real
  names stay where the user must know the service.
- **Possible connections show in the web app before applying too**, for a
  job and for a company (`GET /companies/{key}/connections`).
  Both routes add the applicant's imported people through
  `routers/connections.add_known`, on the event loop, never in `to_thread`.
  `GET /jobs/{id}/connections` uses `postings.reachable` for a signed-in
  applicant (a listed job, or one they track that the feed doesn't list or has
  closed) and `postings.listed` otherwise. `POST /autofill/connections` is
  gone. `/connections/note` and `/connections/search` read a job the same way.
- **In progress.** `POST /jobs/added-by-link` with `track_only` and `started`
  (422 without `track_only`) tracks a job at `in_progress`; the extension
  sends it when the applicant presses Fill on an application form. A new
  application starts there and a saved one moves there; queued, needs_you,
  skipped and applied or later stay.
  The stage route (`PUT .../applications/{job_id}/stage`) also takes
  `in_progress` from any stage (the Tracker's board moves a job back): it
  changes only the stage, so applied_at, the sent resume, answers and
  events stay, and `fetch_applied` reads no date before applied.
- **Saved answers** (`routers/sent_applications.py`). While the application
  is in progress, queued or needs_you, the extension saves the form's answers
  as a draft (`draft: true`), each replacing the last. Once the site confirms
  the applicant's own submit, the final copy replaces the draft, and may name
  the resume and cover letter the form took. A final copy is never
  overwritten. `extension/src/content/answers.js` decides what is never
  collected.
- Migrations `c8e4a7d2f915` (the enum value) and `e7b3c9a1d4f2` (the draft
  flag and cover letter columns) must run before the code that writes them.
- **Personal tokens** (`connector/personal.py`) are rows in
  `connector_tokens` under one fixed client whose secret nobody knows, so
  `Provider.load_access_token` takes them unchanged and `/token` can never
  mint one. One per applicant; a new one revokes the old, after locking
  the applicant's row so two made at once cannot both stay live. `get_client`
  hides that client and `/authorize` refuses it, so it is never part of an
  OAuth sign-in.
- **`/register` is open, so it is capped** at `oauth.MAX_CLIENTS` (200)
  clients. At the cap, clients that signed no one in (older than a
  sign-in's ten minutes, no live token, no open sign-in) are dropped first,
  so registrations nobody finished can't fill the list for good
  (`oauth._drop_unused_clients`, 2026-12-16 audit). Each address may also
  call `/register` 60 times an hour and `/authorize` 30 times in ten minutes
  (`connector/server.py`, `registrations` and `sign_in_starts`, a 429 with
  Retry-After past that); `/register` calls come from Claude's and ChatGPT's
  shared servers, hence the higher limit. The consent page marks a client name as "chosen by the app"
  unless the redirect goes to claude.ai, claude.com or chatgpt.com.
- **Only Claude's and ChatGPT's callbacks register** (`oauth._allowed_redirect`):
  Claude's two `/api/mcp/auth_callback` URLs, ChatGPT's
  `https://chatgpt.com/connector_platform_oauth_redirect` and its
  per-connection `https://chatgpt.com/connector/oauth/<id>` (OpenAI's Apps
  SDK auth docs; ChatGPT uses the per-connection one because this server
  sends no `iss` with its codes), and loopback only behind
  `CONNECTOR_LOOPBACK_REDIRECTS`. Each is matched as a whole string, so a
  query, fragment, port or extra path is refused. A new client's callback
  needs its own entry and look-alike tests in
  `tests/test_security_connector_oauth.py`.
- **Claude Desktop uses `connector/stdio.py`**, a standard-library stdio
  bridge it starts with `docker exec`. Its remote connectors come from
  Anthropic's cloud and cannot open a self-hosted `localhost`. Tests:
  `tests/test_hireloop_mcp.py`.

## Inherited, inert features

The code came from WorkIt's MIT release. These parts remain in the repo, work
as before, and have no live counterpart in HireLoop. Do not build on them
without a decision, and do not delete them in passing:

- **`/apply-app` routes** (`routers/apply_app.py`, `services/app_sign_in.py`)
  are all live: `sign-in`, `session` and the two `web-view` ones sign the
  extension and the apps in through the website (`docs/auth.md`), and `answered`
  and `PATCH profile` are Application Info's own answers. The rest served a
  desktop app that is not part of this repo and went on 2026-12-27, with
  `/extension/rules` and `app/apply_prompts/`.
- **Fill reports** (`routers/fill_reports.py`, `fill_events.py`, the
  `/admin/*` pages): they depend on an engine that was left out.

## Tests

- **Database tests run on a local Postgres with pgvector**, never on a shared
  database:

  ```
  docker run -d --name hireloop-test-db -e POSTGRES_PASSWORD=postgres -p 54330:5432 pgvector/pgvector:pg17
  uv run pytest
  ```

  Without Docker, any Postgres works if its pgvector is 0.7 or newer (the
  migrations use `halfvec`); Ubuntu's `postgresql-16-pgvector` 0.6 fails
  every database test with `type "extensions.halfvec" does not exist`.
  `TEST_DATABASE_URL` points at another server (default
  `postgresql://postgres:postgres@localhost:54330/postgres`). `conftest.py`
  refuses a host that is not localhost. Inside the Compose stack, point it at
  the published Postgres port (`54322`) with the stack's password.
- **Each run, and each xdist worker, makes its own database**, creates a stub
  `auth.users`, migrates to head through Alembic, and drops it at the end. A
  test never relies on another test's rows or order and writes files only
  under `tmp_path`. A failed migration fails every database test.
- **The test database gets Supabase's search path** (`"$user", public,
  extensions`). pgvector lives in `extensions`; without it a cosine query
  fails with "operator does not exist".
- **Without a database the tests skip**, with a message saying how to start
  one. When `CI` is set they fail instead.
- **Never take "today" from a module-level now.** pytest imports a file minutes
  before a worker runs its tests, so a run that crosses midnight UTC seeds rows
  on one day while the endpoint counts another (CI, 2026-12-17 23:57 UTC). A test
  that counts a day asks for the `now` fixture (`tests/conftest.py`), which waits
  out the last two minutes of the UTC day; its clock is `tests/clock.py`.
- **Never import `tests/conftest.py` from a test.** Loading it a second time
  picks a new random test database name and points `DATABASE_URL` at it, a
  database nobody created, so every later database test fails with "database
  does not exist" (CI, 2026-12-18: 1,134 errors). Put a helper a test needs in
  its own module under `tests/` and import it from both.
- **Write them `async def` with `pytestmark = pytest.mark.anyio`.** Call the
  API through `httpx.AsyncClient(transport=httpx.ASGITransport(app=app))`.
  Seed with `async with database() as s:` and `s.commit()` so the API's own
  session sees the rows.
- **Override `get_current_account`, not the token.** Return an
  `AuthenticatedAccount` for a seeded row; a profile row needs its
  `auth.users` row first (`tests/test_database_smoke.py`). `GET /jobs` reads
  the viewer from `get_signed_in_applicant_id`, a separate override.
- **Routes that touch Supabase** need the module's `get_supabase`
  monkeypatched, or the test hits a real service
  (`tests/test_sent_resumes.py`'s `storage` fixture).
- **Model routes** swap the model with `tests/fake_models.py` (`use(fake)`,
  then `clear()`). Overriding `get_llm` alone leaves a route that asks for
  another size on the real model. Every test gets an unreachable model unless
  it installs its own (`_model_down` in `conftest.py`).
- **A new resume layout that parses wrong becomes a fixture first**
  (`tests/fixtures/`, expected output in `tests/test_resume_parser.py`).
- **An auto-apply test seeds a supported hiring system's `apply_url`**
  (Greenhouse in most). The queue refuses hosts not in
  `app/auto_apply/hosts.py` with a 404, and Workday too: `NOT_YET` there
  leaves out a system the extension fills but Auto Apply can't finish alone
  (Workday wants an account and an emailed link on each company's site;
  Raymond's call, 2026-12-30). Take it out of `NOT_YET` once it can. The
  admins' off switch is not for this: it stops the person's own fills too.
- **A test that counts rows by day** counts back from the start of a day,
  never from "now" by hours, or it fails between 00:00 and 01:00 UTC.
- **Tectonic tests** (resume PDFs) skip when Tectonic's package bundle is
  missing.

## Still open

- `alembic check` (model drift) is not enforced anywhere yet.
- Optional SMTP in place of SES (see "Email").
- The rest of reading Gmail (see "Email").
- Hiding the UI of inherited, inert features.
