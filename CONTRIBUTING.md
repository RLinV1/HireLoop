# Contributing to HireLoop

Thanks for helping. This page is the short path from a fresh clone to a pull
request. The rules themselves live in the `CLAUDE.md` files, one per folder,
and this page points to them rather than copying them.

## Before you start

1. Read the newest notes in `docs/sessions/`: what was done last and what is
   still open.
2. Read the root `CLAUDE.md`, then the `CLAUDE.md` of the folder you will
   change (`backend/`, `frontend/`, `scout/`, `scraper/`). New to the code?
   Start with `docs/architecture.md`.

## Set up and test each part

Each part has its own toolchain. Nothing is installed at the repo root.

| Part | Set up | Test |
| --- | --- | --- |
| `backend/` | `cd backend && uv sync` | `uv run pytest` (see below for the test database), `uv run ruff check .` |
| `scout/` | installed by `backend/`'s `uv sync` | from `backend/`: `uv run pytest ../scout/tests`, `uv run ruff check ../scout` |
| `frontend/` | `cd frontend && npm install` | `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`; CI tours every page in a browser (`docs/ci.md`) |
| `extension/` | `cd extension && npm install` | `npm test`, `npm run lint` |
| `scraper/` | nothing: standard library only | `cd scraper && uvx pytest`, `uvx ruff check .` |
| `android/` | a JDK 17+; the Android SDK for the app itself | `cd android && ./gradlew :core:test` (no SDK: add `-Phireloop.coreOnly=true`), `./gradlew :app:assembleDebug` |
| `desktop/` | `cd desktop && npm ci` | `npm run typecheck`, `npm run format:check`, `npm test`, then `npm run build && npx playwright test` (`desktop/CLAUDE.md`) |
| `ios/` | a Mac with Xcode 16+, XcodeGen | `cd ios/HireLoopCore && swift test`; the app: `ios/CLAUDE.md`, Commands |

The backend's database tests skip without a local Postgres with pgvector. To
run them, start one first:

```bash
docker run -d --name hireloop-test-db -e POSTGRES_PASSWORD=postgres -p 54330:5432 pgvector/pgvector:pg17
```

Resume PDF tests also need Tectonic: `cd backend && uv run python scripts/fetch_tectonic.py`.
`backend/CLAUDE.md` (Tests) has the details.

To run the whole app, use the Docker Compose stack in the
[README](README.md#quick-start).

## Make a change

- Branch off `main` with a name that says what it does: `<type>/<topic>`,
  such as `fix/login-timeout` or `docs/contributing-guide`.
- Every pull request carries one OpenSpec change and archives it as its last
  commit (`openspec/README.md`). CI runs `openspec validate --all --strict`.
- Commit messages and the pull request title follow Conventional Commits
  (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`). The title decides
  the next version, so get it right (`docs/releases.md`).
- A `feat` pull request tells users about it in one plain line of its
  description, `What's New: <title>. <detail>`, or `What's New: none`
  (`docs/releases.md`).
- Update the nearest `CLAUDE.md`, or the doc it points to, in the same change,
  and add a dated note to `docs/sessions/`.
- Never edit a `version` field or `CHANGELOG.md` by hand, and never commit a
  `.env` file or other secret.
- A schema change is an Alembic migration, committed with the code that needs
  it. Never run a migration against a database yourself
  (`backend/alembic/CLAUDE.md`).

## Ground rules

- HireLoop runs on each user's own server, and one shared live site runs
  the same code (`HIRELOOP_HOSTED`). A new outbound network call needs an
  off switch and a line in `selfhost/NO-PHONE-HOME.md`.
- The extension never touches a CAPTCHA. It presses Create Account, Sign In,
  Verify, Submit and a Workday step's Save and Continue only through the checked
  presses in `src/content/submit.js`, each under the setting and limits in the
  root `CLAUDE.md` (Layout, `extension/`). It never presses Next otherwise.
- Copy nothing more from WorkIt: no code, docs or fixes, from any part of its
  repo. It stopped being MIT on 2026-12-22. The WorkIt code already here was
  taken before that, under MIT (root `CLAUDE.md`, Clean-room rule).

## License

By contributing you agree that your work is released under the
[MIT license](LICENSE).
