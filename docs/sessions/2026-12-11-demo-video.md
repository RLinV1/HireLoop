# 2026-12-11: recorded demo, landing-page video, two job-fetch fixes

## What changed

- **`extension/test/browser/demo.mjs`** (`npm run demo` in `extension/`):
  a Playwright walk through the app on a running stack, recorded as video
  plus one screenshot per step. A fresh account signs up (confirm through
  Mailpit), onboarding reads `08_new_grad.pdf`, then the Jobs page, the
  experience bank, a real posting's ATS score, Tailor My Resume and Write
  Cover Letter on the stack's local model, the builder and Download menu, AI
  Models, Application Info, the Password Manager, then the extension: popup
  sign-in, a mock Greenhouse form and a mock Workday Create Account page.
  It fails a step if a fixture saw a submit, and never presses Submit or
  Create Account. With ffmpeg it writes an MP4 with the model's waits sped
  up (marked on screen) and a poster.
- **Home page: "See HireLoop work"** (`frontend/src/app/(landing)/demo-video.tsx`)
  under the hero, playing `public/demo/hireloop-demo.mp4`. README links the
  same file. How to record it again: `frontend/docs/demo-video.md`.
- **Fix: a fresh stack's first job fetch could save no postings.**
  `bulk_log_tasks` built a multi-row INSERT whose rows had different keys
  (only failed boards had `error`); SQLAlchemy refuses that, the writer
  stopped, and every board result after it (about 4,000) was dropped.
  Every row now carries the same keys. Test:
  `test_bulk_log_tasks_mixes_failed_and_done_rows`.
- **Fix: every round with a keyword limit failed at the end.**
  `chosen_model` left its read's transaction open, so `_extract_keywords`'s
  `conn.begin()` raised. It now ends the read. Test:
  `test_chosen_model_ends_its_read_so_keywords_can_begin`. Checked live:
  keyword reading runs after the round.

## Decisions

- The demo uses mock application pages only, labelled on screen; real
  hiring-system pages stay for tests that stop before submit.
- The video is a file in `frontend/public/demo/` served by the app itself,
  so the page makes no outside request.
- Model waits are sped up in the MP4, not cut, and the video says so.

## Sandbox notes (not bugs)

- Docker Hub rate-limited pulls; a retry a minute later worked.
- Tectonic's compile strips the environment (`_env`), so behind an
  intercepting proxy the image's warm step can't reach its bundle host. I
  warmed the cache with a one-off image layer outside the repo. On a normal
  network `TECTONIC_BUILD=warm` works as is.
- Ollama in the stack can't use the sandbox proxy either; the model was
  pulled into the `ollama-data` volume from a one-off container.

## What is left

- After a stack restart mid-round, the cycle lease stays held until it
  expires (about 10 minutes), and that round's `jobs` service then waits
  `JOBS_REFRESH_HOURS` (3 h) before trying again. A shorter retry when the
  lease is held would fill a fresh stack sooner.
- The `jobs` service's keyword reading (100 per round) shares the one local
  model with the user's own Tailor and cover letters and slows them on a
  CPU-only machine. Consider pausing it while a user request runs.
- Real Claude Desktop with the MCP server is still untried.

## Later the same day: a short, narrated cut

Raymond watched the first video and asked for narration, muted by default
on the home page, a much shorter cut, no raw HTML form, and the extension on
a real posting recorded on his computer.

- `demo.mjs` rewritten: setup and model waits are recorded but cut (about
  85 s left); every caption is also spoken by a local Kokoro voice
  (`demo-tts.py`, optional) and holds for its line; the audio is placed by
  the cut's timeline. Lines live in `LINES`.
- Practice pages with their own styling, a made-up company and an on-screen
  "practice page" note: `test/fixtures/demo-application.html`,
  `demo-create-account.html` (same markup as the test fixtures).
- Home page: the video autoplays muted and loops; the tag is written as
  plain HTML because React leaves `muted` out of server HTML.
- `live.mjs` takes `RECORD=<file.webm>` to film a fill on a real posting
  (via `launch(..., { video })` in `harness.mjs`). Run on Raymond's machine
  for the Quora posting on Ashby he chose.

Seen: Tailor on qwen3.5:4b kept 0 changes in all four runs (`propose` drops
or the model returns none); worth its own look. The API logs a missing
`/app/autofiller_extension/fill-engine` rules table at start-up: a WorkIt
leftover path that HireLoop never ships (clean-room rule); worth removing.

### Real posting clip (Ashby, Quora)

A run of `live.mjs` with `RECORD` on Raymond's Windows machine filled 12
fields of a live Quora posting on Ashby for the test applicant and submitted
nothing (17 write attempts blocked). The clip was left out of the home-page
video because it shows two problems: the extension typed "B.S." into the
graduation date field and left the date picker open, and Ashby showed
"Jordan_Rivera_Resume.pdf failed to upload" because live.mjs blocks the
upload POST. Open: fix the Ashby date-field fill, let live.mjs allow Ashby's
resume upload (it is not a submit), then re-record and splice it in.
Raymond's machine: a stash "local compose health tweak before demo" on main
(`git stash pop` on main restores it).
