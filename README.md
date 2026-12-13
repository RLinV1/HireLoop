# HireLoop

<img src="frontend/public/hireloop-logo.svg" alt="HireLoop" height="48">

A self-hostable job search app: a jobs feed, a resume builder with AI
tailoring, a job assistant, application tracking, and a Chrome extension that
fills job applications from your own data for you to review and submit.

Everything runs on your own machine or server with Docker Compose, including
the database, auth and file storage (self-hosted Supabase). Nothing is sent to
any hosted service unless you configure one, such as an LLM API key.

## See it work

[![HireLoop demo: sign up, read a resume, ATS score, tailor, cover letter, and the extension filling an application](frontend/public/demo/hireloop-demo-poster.jpg)](frontend/public/demo/hireloop-demo.mp4)

A narrated, 85-second run on a local install with a local model: resume
reading, the Jobs page, the ATS score, Tailor My Resume, a cover letter, and
the extension filling an application from its side panel and stopping
before Submit. It has captions, and it plays muted on the app's See HireLoop work page (`/demo`). How it is made:
[frontend/docs/demo-video.md](frontend/docs/demo-video.md).

## Quick start

```bash
git clone https://github.com/RLinV1/HireLoop.git
cd HireLoop
./selfhost/supabase/generate-keys.sh           # writes selfhost/.env with fresh secrets
docker compose -f selfhost/docker-compose.yml up -d --build --wait
```

Then open http://localhost:3000. Full guide, production setup with HTTPS,
LLM options (bring your own key or local Ollama), email, backups and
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
| `scraper/` | Job board scraper (Python package used by the API) |
| `extension/` | Chrome extension (MV3) that fills applications for review |
| `selfhost/` | Docker Compose stack, Dockerfiles, self-hosted Supabase |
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

## Credits

HireLoop is built on [WorkIt](https://github.com/workitjobs/workit) by Xiang
Liu, Brian Cao, Andrew Shi, Lisul Elvitigala and Vedant Vyas, used under the
MIT license. Only WorkIt's MIT-licensed code is included. WorkIt's proprietary
browser extension, desktop app and private engine are not part of this
repository; HireLoop's extension is a separate, original implementation.

## License

[MIT](LICENSE). The WorkIt copyright notice is kept as the license requires.
