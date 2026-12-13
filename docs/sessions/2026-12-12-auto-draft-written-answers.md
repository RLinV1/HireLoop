# 2026-12-12: Auto-draft written answers

## What changed

- `GET /autofill/ai` (`routers/autofill.py`, `schemas/autofill.HelperAI`):
  the Settings > AI Models writer, whether the stack's model can answer now
  (`services/models.large_ready`: Local AI on and its model on Ollama, or a
  hosted endpoint in the large chain), whether the applicant's Claude is
  connected (a live personal token or OAuth refresh token), and drafts left
  today. It asks no model and counts no use.
- Extension auto-draft (`src/content/panel.js`, `autoAnswer`, `pickWriter`):
  after the review draws, the side panel asks that route and drafts each
  written question it can type into, with the chosen writer when it can
  answer, else the other one. Local: one question at a time through
  `POST /autofill/draft`, stopping at the first error. Claude: the Ask
  Claude request, sent for the user. Each answer goes into its box through
  `fill.fillAnswer`, only while the box is empty, marked "review".
- Side panel setting "Draft written answers with my AI model"
  (`chrome.storage.local.autoDraft`, on unless false).
- Tests: `backend/tests/test_ai_ready.py`, two route tests in
  `test_autofill_helper.py`, `extension/test/auto-draft.test.js`. The
  browser harness (`test/browser/harness.mjs`) turns auto-draft off unless
  a run passes `autoDraft: true` (only `run.mjs`, whose stub answers that no
  model runs), so real-stack runs keep their blank-question checks.
- OpenSpec change `add-auto-draft-written-answers`, archived.

## Decisions and why

- Raymond (2026-12-12): "what about questions in the job description the
  extension should auto generate if it has an ai model running", "either
  locally or using the mcp server". So drafting starts on its own, and the
  answer goes into the form, not only into the panel.
- Never replace text already in a box, and never put in a draft holding a
  placeholder (`[name]`): the user must fill those first.
- The extension still never submits; the user reads each answer in the form.
- With Claude, auto-draft can only send the request: Claude answers when the
  user says "Answer my HireLoop questions". The panel says so.

## What is left

- The database route tests were written but not run in the cloud session
  (no Postgres with pgvector 0.7+ there). Run `uv run pytest
  tests/test_autofill_helper.py` against the test database.
- The Chrome browser tests (`npm run test:browser`) were not run (no Chrome
  in the cloud session).
- A Fill again while a Claude request is pending sends a second request; the
  first stays pending until it expires.

## How to pick up

Read `extension/README.md` ("Written questions", auto-draft) and the
`extension-autofill` spec's auto-draft requirement.
