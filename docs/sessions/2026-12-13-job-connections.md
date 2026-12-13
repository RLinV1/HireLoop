# 2026-12-13: Possible connections for each job

Raymond asked for HireLoop to suggest people he could reach out to for each
job.

## What changed
- `backend/app/services/connections.py`: the posting's own contacts (labeled
  names and addresses, leaving out privacy, legal, accommodation and no-reply
  desks), LinkedIn people searches for recruiters, the hiring team, people in
  the role and alumni of the applicant's schools, a site search of the
  employer's domain, and the drafted note's prompt.
- Routes in `routers/connections.py`: `GET /jobs/{id}/connections`,
  `POST /autofill/connections`, `POST /connections/note`.
- Web app: "Possible Connections" on the job's Company tab, with Draft a note
  and Copy for a signed-in seeker.
- Extension: a "Possible connections" section in the side panel review,
  loaded when opened.
- Docs: `docs/connections.md`, `extension/README.md`, `extension/PRIVACY.md`,
  `GLOSSARY.md`, root `CLAUDE.md` doc list. OpenSpec change `job-connections`
  (new capability).

## Decisions
- Search links, not lookups. LinkedIn's terms forbid scraping, so HireLoop
  builds the search address and the applicant's own browser opens it. The
  stack makes no new outbound call, so `selfhost/NO-PHONE-HOME.md` is
  unchanged.
- Nothing about the people found is stored; posting contacts are re-read on
  each request.
- The note reuses the drafted-answer limit (`Feature.AUTOFILL`) rather than
  a new limit and setting, since it is the same kind of short draft.
- Alumni searches use the schools in the experience bank's education entries
  (newest first, at most 3). Signed out, there are none.

## Checks
- `uv run pytest tests/test_connections.py tests/test_model_sizes.py`, the
  whole suite without a database (2518 pass), `uv run ruff check .`.
- Frontend `npm run typecheck`, `eslint`, `node --test src/lib/connections.test.ts`.
- Extension `npm test` (all pass, `test/connections.test.js` new).
- Not run: the extension's Chromium run (`npm run test:browser`) and a look
  at the Company tab on a live stack.

## Live web search (added after the PR opened)
- Raymond: "we can integrate it with the ai models if they have live web
  search". Added `SCOUT_ENDPOINTS_SEARCH`, its own chain with no fallback
  (a model that can't search would make people up), `POST /connections/search`
  and a "Search the Web for People" button on the Company tab and in the side
  panel, shown only when the chain is set. Off by default.
- Plain text reply parsed by `people_in_reply`, since Groq's compound models
  take no `response_format`. Not tried against a live Groq or Perplexity key.

## Left
- Importing the user's own contacts (a LinkedIn connections export or Gmail
  contacts) to name people directly. Needs a table and a retention rule.
