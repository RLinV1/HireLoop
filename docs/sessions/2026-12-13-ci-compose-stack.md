# 2026-12-13: CI for the Compose stack, browser tests and formatting

## What changed

- `.github/workflows/ci.yml`: new job "Compose stack" builds the api and web
  images, starts `selfhost/docker-compose.yml` without Ollama, runs
  `selfhost/smoke_test.py --jobs-wait 600 --logos`, then the extension end to
  end (`extension/test/browser/real.mjs`) against the stack. The extension
  job now builds the store zip and runs `test:browser` in Chrome for
  Testing. The frontend job checks Prettier; the scraper job runs ruff and
  checks the CLI starts.
- `selfhost/smoke_test.py`: sign-in and sign-up page checks; opt-in
  `--jobs-wait` and `--logos` (both need the internet).
- `frontend/`: Prettier over the 11 files that failed `format:check` on main.
- `docs/ci.md`: the jobs and how to run each locally.
- `real.mjs` had not been run since release 0.11.0. Brought up to date: the
  Password Manager page's new layout, the side panel's "Sign in from the
  HireLoop side panel first", and the resume header's LinkedIn address.
- Two extension bugs it found, fixed: `matcher.js` left a "Graduation year"
  list empty unless it sat under an Education heading (the Greenhouse end
  date fix asked that of every "graduation/completion/end ... year"; now only
  "End date" needs it). `main.js` let the Workday step-follow fill run again
  on a step the applicant had just filled with Fill; a late run could still
  be going after Save and Continue and mark the next step's date boxes
  "needs you" (one run in three locally). Now a step filled once is skipped.

## Decisions

- Built on the CI workflow the AWS deploy change added (#94) instead of a
  second workflow, so Deploy still waits on one CI run.
- The logo check takes the most common company domains from GET /jobs and
  passes when one of them serves an image, so one site being down doesn't
  fail CI. It then reads the same logo from the API to check the stack kept
  it, and checks a domain no posting names gets 404.
- `real.mjs` signs its new account in at once, so the API restarts with
  `AUTH_AUTOCONFIRM=true` after the smoke test has checked the email
  confirmation path with it off.
- `alembic check` is not a gate: on main it reports model and migration
  differences (bank_entries columns no model has, apply_reports nullability,
  a scraper_tasks index). Each needs its own decision.

## Left

- Decide the `alembic check` differences above, then add it to the Backend job.
- Docker build caching (buildx with the GitHub Actions cache) if the stack
  job gets slow.

## Pick up

`docs/ci.md` lists every job and its local command.
