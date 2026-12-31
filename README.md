# HireLoop

<img src="frontend/public/hireloop-logo.svg" alt="HireLoop" height="48">

A self-hostable job search app: a jobs feed, a resume builder with AI
tailoring, a job assistant, application tracking, and a Chrome extension that
fills job applications from your own data for you to review and submit.

HireLoop's main goal is to help you find a full-time job or an internship. Its
list of job boards leaves out gig work, such as freelance AI training tasks.

Everything runs on your own machine or server with Docker Compose, including
the database, auth and file storage (self-hosted Supabase). Nothing is sent to
any hosted service unless you configure one, such as an LLM API key. The same
code also runs a shared live site, where AI comes from your own Claude over
MCP or your own Anthropic or OpenAI API key, never a model the site runs
([docs/ai-models.md](docs/ai-models.md)).

## See it work

[![HireLoop demo film: find a job, tailor your resume, Auto Apply fills the form, and the Tracker follows it](frontend/public/demo/hireloop-film-poster.jpg)](frontend/public/demo/hireloop-film.mp4)

An 80 second film: find a job, tailor your resume to it and press Auto Apply.
The extension fills the form, a person presses Submit, and the Tracker follows
the application. The screens are the real app; the people, companies and
answers are made up. It also plays on the app's See HireLoop work page
(`/demo`). How it is made:
[frontend/docs/demo-film.md](frontend/docs/demo-film.md).

## Quick start

```bash
git clone https://github.com/RLinV1/HireLoop.git
cd HireLoop
./selfhost/supabase/generate-keys.sh           # writes selfhost/.env with fresh secrets
docker compose -f selfhost/docker-compose.yml up -d --build --wait
```

Then open http://localhost:3000. Full guide, production setup with HTTPS,
LLM options (bring your own key, your own Claude over MCP, or local Ollama),
email, backups and
upgrades: [selfhost/README.md](selfhost/README.md).

The Chrome extension: [extension/README.md](extension/README.md).
What the app can still contact on the network:
[selfhost/NO-PHONE-HOME.md](selfhost/NO-PHONE-HOME.md).

## Repository layout

| Folder | What it is |
| --- | --- |
| `backend/` | FastAPI API, Alembic migrations |
| `frontend/` | Next.js web app |
| `scout/` | Job assistant and LLM layer (Python package used by the API) |
| `scraper/` | Scraper for company job boards (Python package used by the API) |
| `extension/` | Chrome extension (MV3) that fills applications for review |
| `android/` | Android app with four tabs: Swipe (right queues a match for auto apply, left skips it), Auto Apply (Submit for me and the statistics), and Documents and Profile, which show the website's own pages |
| `desktop/` | Mac, Windows and Linux app: the website in its own window, with a tray icon and notifications ([desktop/README.md](desktop/README.md)) |
| `ios/` | iOS app: the same four tabs as the Android app (Swipe, Auto Apply, Documents, Profile) |
| `selfhost/` | Docker Compose stack, Dockerfiles, self-hosted Supabase |
| `infra/` | Terraform and deploy files for AWS and Google Cloud |
| `openspec/` | How each feature behaves today, and the change each pull request makes |
| `docs/` | Design notes; `docs/sessions/` has a log of each working session |

## Development

Backend: `cd backend && uv sync && uv run uvicorn app.main:app --reload`.
Frontend: `cd frontend && npm install && npm run dev`. Both read settings from
a `.env` file (see `.env.example` and `frontend/.env.example`); pointing them
at the compose stack's Supabase works.

Tests: `uv run pytest` in `backend/`, `npm test` in `frontend/` and
`extension/`, `uvx pytest` in `scraper/`. The backend's database tests need a
local Postgres with pgvector: [CONTRIBUTING.md](CONTRIBUTING.md) has the
one-line Docker command and the rest of the checks.

Contributors and coding agents: read [CONTRIBUTING.md](CONTRIBUTING.md), then
`docs/sessions/` for recent work and open items, then the `CLAUDE.md` file in
the folder you're changing.

## License

[MIT](LICENSE). HireLoop started from the MIT-licensed code of WorkIt. Thanks
to its authors.
