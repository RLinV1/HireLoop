# 2026-12-10: connect Claude through an MCP server

## What changed
- **HireLoop MCP tools** (`backend/app/connector/hireloop.py`) on the MCP
  server inherited from WorkIt (`/mcp`, Streamable HTTP, its own OAuth):
  `get_my_profile`, `get_pending_questions`, `save_question_answers`,
  `save_cover_letter`, and the prompt `answer_my_hireloop_questions`. The
  user's own Claude does the writing; no API key, no model call on the
  server. Server name is now HireLoop.
- **Upstream batch-apply tools off by default** (`CONNECTOR_LEGACY_TOOLS`,
  default false; the test suite sets it true). They read a queue only
  WorkIt's proprietary extension fed.
- **Personal tokens** (`connector/personal.py`): `hl_...`, a year, one per
  applicant, stored hashed in `connector_tokens` under a fixed client no one
  can trade codes for. Made in the extension popup's **Connect Claude**.
- **Stdio bridge** (`connector/stdio.py`, stdlib only) for Claude Desktop,
  run with `docker exec -i ... .venv/bin/python -m app.connector.stdio`.
  Claude Desktop's remote connectors come from Anthropic's cloud and can't
  reach a self-hosted localhost.
- **Extension routes** `backend/app/routers/claude_requests.py`:
  `/autofill/claude/requests` (+ `/{id}` GET/DELETE) and
  `/autofill/claude/token` (GET/POST/DELETE). New table `claude_requests`,
  migration `c1a7e5d3b902` (RLS on). The compose `migrate` service applies
  it on the next `up`.
- **Extension**: the panel's **Ask Claude** box under Written questions
  (optional cover letter, polls every 4 s for up to 30 min, shows each
  answer in its question's box to edit and insert, **Stop waiting**); the
  popup's **Connect Claude** (make, revoke, copy setups for Claude Code and
  Claude Desktop). The token requests are popup-only in the service worker.
- Compose sets `CONNECTOR_LOOPBACK_REDIRECTS=true` so Claude Code's OAuth
  sign-in works locally.
- Docs: `docs/claude-mcp.md`; pointers in root, backend CLAUDE.md, the
  extension README and `selfhost/README.md`.

## Verified
- Backend: full suite `uv run pytest -n 6`: 3146 passed, 131 skipped (same
  skips as before) after one connector test was updated for two prompts;
  ruff clean; new `tests/test_hireloop_mcp.py` (10 tests).
- Live: uvicorn with legacy tools off on a migrated local Postgres; the
  official MCP Python client drove the stdio bridge (initialize, list 4
  tools and the prompt, profile, pending form, save, form gone).
- Claude Code 2.x: `claude mcp add --transport http ... --header
  "Authorization: Bearer hl_..."`, then `claude mcp list` shows
  `hireloop ... Connected`.
- Extension: `npm test` 46/46 (two new panel tests), `npm run lint`.

## Not verified / open
- Not run in Claude Desktop itself, nor the Docker-exec form of the bridge
  against the built compose image (the bridge was run from the backend venv).
- Claude Code's OAuth sign-in against the self-hosted consent page wasn't
  run end to end (the OAuth code is upstream's and has its own tests).
- The popup's Claude Desktop setup assumes the container is `workit-api-1`
  (compose project `workit`). If the docs/rename thread renames the compose
  project, update `CONTAINER` in `extension/src/popup/popup.js` and
  `docs/claude-mcp.md`.
- No web-app page for tokens yet; only the extension popup makes them.
- `test:e2e` (real stack) doesn't cover Ask Claude yet.
- Cover letters live on the `claude_requests` row (24 h window for pending
  forms, rows deleted after a day on the next Ask Claude). They don't show
  on the web app's Documents page yet.

## How to pick up
Read `docs/claude-mcp.md`. Backend tests: `docker run -d -p 54330:5432 -e
POSTGRES_PASSWORD=postgres pgvector/pgvector:pg17`, then from `backend/`
`uv run pytest tests/test_hireloop_mcp.py`.
