# 2026-12-11: resume builder audit, Tailor with my Claude

## What changed

- **Audit.** The resume builder is in good shape: create and edit sections,
  page settings, Jake's template, PDF, Word and LaTeX downloads, many built
  resumes plus uploads, one tailored resume per posting, the ATS score panel
  in the editor. All 3,396 backend tests and 291 web tests passed before any
  change. The one gap against the core scope: **Tailor ran only on the
  stack's local model**, even when Settings > AI Models said My Claude.
- **Tailor with my Claude.** With My Claude as the writer, Tailor Resume
  leaves the run for the user's own Claude over the MCP server
  (`docs/tailor_resume.md`, "Tailor with my Claude"):
  - `services/tailor_run.py`: the run split out of `routers/tailor.py` into
    `prepare` (every check, the view, ranks, prompt) and `save` (truth rule,
    save, Tracker), shared by the local and the Claude path. The router is
    now thin; local behaviour is unchanged (all Tailor tests pass as before).
  - New table `tailor_requests` (migration `f2b7c4e9a1d6`, RLS on, no
    policies). It stores the prompt and the bullet handle map.
  - Stream line `{"type": "waiting", "request_id"}` and
    `GET /applicants/{id}/tailor/requests/{request_id}`.
  - MCP: `get_pending_tailoring`, `save_tailored_resume`, prompt "Tailor my
    HireLoop resume".
  - Web: the Tailor dialog shows "Waiting for your Claude" with what to ask
    Claude and Stop Waiting, polls every 3 s, then opens the review as a local
    run does. Settings > AI Models text and docs updated.
- Tests: `backend/tests/test_tailor_claude.py` (5); `test_connector.py` now
  expects 3 prompts.

## Decisions

- Claude's save re-reads the resume and refuses (row `failed`, 409) when the
  bullet handles differ from the press, so a rewording never lands on another
  bullet. The user presses Tailor again.
- Keyword extraction stays on the local model (it is cached on the posting
  before the hand-over).
- A run waits 24 hours; at most 10 wait at once (429 past that).

## Not verified / left

- Not tried with a real Claude Desktop or Claude Code: needs Raymond's machine.
- Apply migration `f2b7c4e9a1d6`: the `migrate` service does it on the next
  `docker compose ... up`.
- PDF compiles could not run in the cloud sandbox (Tectonic's bundle host is
  blocked), so render tests were skipped here.
- Still only one PDF template (Jake's) plus the plain Word file. A second
  ATS-safe template is the next biggest gap.
- `tailor_requests` and `claude_requests` have no retention rule yet.

## How to pick up

Backend tests: start Postgres with pgvector 0.8, then
`TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres uv run pytest -n auto`
in `backend/`. Web: `npm test` and `npm run typecheck` in `frontend/`.
