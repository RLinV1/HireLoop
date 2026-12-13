## Why

Raymond asked for more CI checks: "lint, tests, images and everything to make
sure our docker compose works". CI ran each part's unit tests, but nothing
built the Docker images, started the Compose stack or checked it end to end,
the extension's browser tests never ran, and Prettier and the scraper's ruff
were not checked. He also asked whether the company logo fix works on a
running app, which no check could answer.

## What Changes

- `.github/workflows/ci.yml`: a new Compose stack job builds the api and web
  images, starts the stack from `selfhost/docker-compose.yml` without Ollama,
  runs `selfhost/smoke_test.py` with the Jobs page and logo checks, then runs
  the extension end to end (`real.mjs`) against it. The extension job adds
  the store zip and the browser tests in Chrome for Testing. The frontend job
  adds `format:check`; the scraper job adds ruff and a start-up check.
- `selfhost/smoke_test.py`: checks the sign-in and sign-up pages, and two
  opt-in checks that need the internet: `--jobs-wait` (the Jobs page has
  postings) and `--logos` (a real company's logo through the web app, kept by
  the stack, and a refused unknown domain).
- `frontend/`: Prettier run over the 11 files that failed `format:check`.
- `docs/ci.md`: every CI job and how to run it locally.
- The first end-to-end runs against the stack found two extension bugs,
  fixed here: a "Graduation year" list outside an Education heading was left
  empty since the Greenhouse end date fix (`matcher.js`), and on Workday the
  step-follow fill could run again on a step the applicant had just filled,
  late enough to mark the next step's date boxes "needs you" (`main.js`).
- `extension/test/browser/real.mjs` and `stack.mjs`: brought up to date with
  the redesigned Password Manager page, the side panel's sign-in wording and
  the resume header's LinkedIn address.

## Impact

Mostly tooling and docs. Two extension fixes change behaviour (see the spec
delta). The Deploy workflows wait for the longer CI run on `main`.
