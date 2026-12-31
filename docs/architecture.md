# Architecture

How HireLoop's parts fit together, for a reader new to the repo. This is the
shape of the system, not a rulebook. Each folder's `CLAUDE.md` holds its rules,
and the design docs in this folder hold schema and feature rationale. Update
this file when the shape changes, not when a screen gets a new field.

HireLoop is self-hosted, open source (MIT) and non-commercial. It runs on the
user's own machine or server, either from source or with Docker Compose. One
shared live site runs the same code with `HIRELOOP_HOSTED=true`
(`ai-models.md`). It was built from the MIT-licensed code of WorkIt.

## The parts

```
 Browser ---HTML, sb-* cookies---> web (Next.js, :3000)
    |                                   | JSON + Bearer token (server to server)
    |  signed file links, OAuth         v
    +--------------------------> api (FastAPI, :8000) --asyncpg--> Postgres + pgvector
    |        |                        |   |      \
    |   supabase gateway (:54321)     |   |       +--> Scout (model seam) --> Ollama or any
    |    auth (GoTrue) . storage      |   |                                   OpenAI-compatible API
    |    mailpit (mail catcher)       |   +--> Storage (resume files, photos)
    |                                 +--> scraper readers --> company job boards
 Chrome extension (extension/) ----> api (/autofill/*, /applicants/*)
 Claude app (the user's own) -------> api (/mcp, OAuth)
```

| Folder | What it is |
|---|---|
| `frontend/` | The Next.js web app. Holds no ORM, connection string or schema. |
| `backend/` | The Python API (FastAPI, SQLAlchemy async, Alembic). The only code that touches the database. |
| `scout/` | `workit_scout`: the model layer. No database, no HTTP. |
| `scraper/` | `workit_scraper`: readers for hiring systems' company job boards. Standard library only. |
| `extension/` | HireLoop's Chrome extension (Manifest V3, no build step). Fills job applications. |
| `selfhost/` | The Compose stack, key generation and the no-phone-home notes. |
| `docs/` | Design rationale. |

Each half has its own manifest, lockfile and toolchain. Python tooling stays in
its package, and the repo root holds none. `frontend/` and `backend/` share no
code and talk over HTTP. The package names keep their old `workit` prefix
(`workit_scout`, `workit_scraper`). Leave them.

## The self-hosted stack

`selfhost/docker-compose.yml` starts, in dependency order:

1. `db`: Postgres with pgvector.
2. `auth`: GoTrue, the Supabase auth service. It signs ES256 access tokens
   (`auth.md`).
3. `migrate`: runs `alembic upgrade head` and exits.
4. `storage`, then `supabase-buckets`: file storage and the private `Resume`
   and `Avatar` buckets.
5. `supabase`: a Caddy gateway at `:54321` in front of auth and storage. It
   replaces Kong, which sends usage reports.
6. `mailpit`: catches confirmation and reset emails at `:8025` until SMTP is
   configured.
7. `api`, then `web`.
8. `jobs`, after `migrate`: scrapes and imports postings
   (`app.scripts.job_refresh`).
9. `ollama`, only with the `local-ai` profile, for Local AI in Settings > AI
   Models.

`selfhost/supabase/generate-keys.sh` writes `selfhost/.env` with fresh secrets.
Ports bind to 127.0.0.1 only. `selfhost/NO-PHONE-HOME.md` lists what the app
never calls, and `selfhost/README.md` is the install guide.

For development without Compose, run the backend with `uv run` and the frontend
with `npm run dev`, against the stack's database and auth.

## A request, end to end

Next **Server Actions and route handlers** call the API server-side, never a
Client Component. So the browser never talks to `:8000`, and the API needs no
CORS for the web app. The browser holds Supabase's `sb-*` cookies on the web
origin. Next reads the access token from the session and forwards it as
`Authorization: Bearer`. `src/proxy.ts` refreshes the session on each request
and is not an auth guard.

The API verifies the token against GoTrue's public JWKS (`app/security.py`),
loads the profile row, and decides what the account may do
(`app/deps.py`, `get_current_account`). Authorization lives in Python, because
SQLAlchemy connects as a privileged role and bypasses RLS. Every table has RLS
on with no policies as a backstop. Signup goes through the API so the account
type lands in `app_metadata` (`auth.md`).

Browsers do reach the Supabase gateway directly for signed file links (profile
photos, resume files) and OAuth. `SUPABASE_PUBLIC_URL` is the address the
browser uses. The API reaches the same services on the internal network.

Other callers use the same API with their own token: the extension signs in
through `/autofill/session`, and the user's Claude app signs in through the
OAuth server the API runs at its root.

## The backend

`backend/app/` layers:

- `routers/`: thin HTTP handlers, one folder of routes per area (jobs, bank,
  built resumes, sent resumes, tailor, tracker, auto apply, autofill, scout,
  connector, and so on).
- `schemas/`: Pydantic request and response shapes. They are separate from
  models: a schema decides the wire, a model decides the row.
- `services/` and `queries/`: the logic and the SQL. Every bank write goes
  through `services/bank.py`.
- `models/`: SQLAlchemy models. `app/models/__init__.py` imports every module,
  so a new model registers itself.
- `connector/`: the MCP server and its OAuth, mounted in the same API.
- `scraper/`: the scrape cycle that publishes into `job_postings`.
- `auto_apply/`: batch apply, which queues applications and prepares the
  resume and answers for each.

**Alembic is the single source of truth for schema.** Every change is a
migration. No one edits the schema through a dashboard, and Claude never runs
`alembic upgrade`, `downgrade` or `stamp`: write the migration, check it with
`--sql`, and tell the user to run it (`backend/alembic/CLAUDE.md`).

## Jobs

The Jobs page feeds on job postings read from **company job boards**, which a
**hiring system** (Greenhouse, Lever, Ashby, Workday and others) hosts. The
catalog of boards is `scraper/boards.csv`. A scrape cycle reads each board,
skips boards whose content fingerprint has not changed, and publishes through
`import_feed` into `job_postings` and `job_locations`. A second phase fetches
description pages. A posting gone from every board for two complete reads is
closed, and one older than two weeks is closed as `filtered_out`. The Jobs
page shows only the last two weeks (`RECENT_DAYS` 14): a posting counts by
its `posted_at`, or by its first import when the employer gives no date; Date
Posted narrows it to 24 hours, 3 days, a week or 2 weeks. The Compose `jobs`
service (`backend/app/scripts/job_refresh.py`) first fills an empty stack
from the job postings snapshot, which the Scrape jobs workflow publishes
every 6 hours. It then runs one cycle when the stack starts and one every
`JOBS_REFRESH_HOURS` after, reads Simplify's, SpeedyApply's, coawp's, CareerKernel's and Jobright's public lists, and
takes keywords from the local Ollama only.

Search is Postgres full text plus role and location filters, and Best Match
uses a vector of the user's bank against each posting's vector. See
`job-pipeline.md`, `search.md` and `job_posting.md`.

## Resumes

Resume facts live once, in the **experience bank** (`bank_by_resume.md`). A
**built resume** is a live choice over the bank (`adr/0001`), compiled to a PDF
by Tectonic from Jake's Resume template (`adr/0002`). An **uploaded resume** is
read into the bank by a model first and the parser behind it (`adr/0006`). A
**sent resume** is a frozen record of what an employer got
(`sent_resume.md`). Tailor rewrites a copy for a job (`tailor_resume.md`), Fit
to One Page cuts it to a page (`cut_to_one_page.md`), and the editor shows edits
as the user types (`live_page.md`). Cover letters are stored and listed
(`cover_letters.md`). Applications and their stages are tracked from the Jobs
page and the Tracker. Each user can connect their own Gmail to
get notification emails (`gmail-notifications.md`); on their own
server they can also let HireLoop read it for suggested stage changes and for
verification codes (`email_tracker.md`).

## Models: Scout and Ollama

`scout/` is the main seam to a language model. Scout's chat, Tailor, keyword
extraction, resume reading, intake, the editor assistant and the extension's
drafted answers all call `workit_scout.llm.LLM`. It speaks the OpenAI protocol,
so the user picks the model:

- **Ollama**, the built-in local option. Compose starts it with the `local-ai`
  profile, and `SCOUT_BASE_URL` defaults to its address, but no feature asks it until a
  user turns Local AI on (`docs/ai-models.md`).
- **Any OpenAI-compatible endpoint** (Groq, OpenAI, Gemini, OpenRouter, vLLM)
  through `SCOUT_BASE_URL`, `SCOUT_MODEL` and `SCOUT_API_KEY`, or a chain of
  endpoints in `SCOUT_ENDPOINTS`.
- **The user's own Claude app**, through the connector (below).
- **The user's own Anthropic or OpenAI key** (Settings > AI Models), for the
  extension's drafted answers only, through `backend/app/services/ai_keys.py`
  rather than Scout. It still removes the identity fields.
- On the live site (`HIRELOOP_HOSTED`), Local AI is off; answers come from
  the user's own Claude over MCP or their own key.

`scout/` never imports `app.*`. The API checks the user's daily AI limits
(`services/usage.py`) and hands Scout the model, the identity fields and the
conversation. **The identity seam** removes a user's name, email, phone and
links from every model call. Vectors come from the embedding provider
(`EMBEDDING_PROVIDER`, `none`, `ollama` or `gemini`). With `none`, nothing is
embedded and Best Match is off.

## The extension

`extension/` is HireLoop's own Manifest V3 Chrome extension. It fills job
applications on Greenhouse, Lever, Ashby, Workday, SmartRecruiters and generic
forms from the user's saved data, and attaches their resume. It talks only to
the user's own HireLoop (`/autofill/config`, `/autofill/session`,
`/autofill/me`, `/autofill/ai`, `/autofill/draft`, the application routes,
and, for Auto Apply, a small script on the web app). It submits only for
Auto Apply's Submit for me, once the person allowed Auto Apply, and Create Account in Auto Apply's tabs or under Create Accounts and Sign In for Me, with Verify in Auto Apply's tabs (`src/content/submit.js`), never touches CAPTCHAs, and shows its review in Chrome's side panel (or, if the user picks it, in the same panel over the page's right edge). A drafted
answer comes from the user's own API key, the local model or Claude, with the
identity removed and no invented facts. See `extension/README.md`.

## The connector

`app/connector/` is an MCP server inside the API at `<CONNECTOR_API_URL>/mcp`,
with OAuth, so the user's own Claude app can connect and write applications
for them. The user approves at the web app's `/connect/claude`, or makes a
personal token in the HireLoop side panel. Claude Desktop reaches it through a
stdio bridge started with `docker exec`. The extension's **Autofill with
HireLoop AI** button hands a question over when Claude is the writer, and
Claude saves answers and cover letters back.
HireLoop calls no model for this: Claude is the user's (`claude-mcp.md`,
`auth.md`).

## Inherited and inert

The code came from WorkIt's MIT release. Some of its parts remain and do
nothing in HireLoop: the fill report routes, the `/admin` pages and the desktop download page. Do not build on them
without a decision.
