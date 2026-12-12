## Why

Raymond asked for a GitHub worker that scrapes job postings and updates the
repo's copy (2026-12-12). The repo's job postings snapshot
(`backend/data/feed.json`) was last refreshed by hand on 2026-12-11, and
nothing loaded it on its own: a fresh stack's Jobs page stayed empty for the
10 to 40 minutes its first scrape takes.

## What Changes

- A scheduled GitHub Actions workflow (`.github/workflows/scrape-jobs.yml`)
  runs the scraper CLI every 6 hours, checks the feed, and lands it as
  `backend/data/feed.json` through a `chore(data): refresh job postings` pull
  request it opens and merges itself. The scraper's memory stays in the
  Actions cache. `chore` commits are never released.
- `app.scripts.check_feed` refuses a feed that doesn't parse, is empty, or
  holds under half the committed postings (unless run by hand with
  `allow_drop`).
- Before its first round, the stack's `jobs` service fills an empty Jobs page
  from the newest snapshot (downloaded from the repo's `main`, else the copy
  in the image). `JOBS_SNAPSHOT=0` turns it off; an empty
  `JOBS_SNAPSHOT_URL` uses only the image's copy.
- Each round closes seeded postings no board read listed within two days,
  once some board has two complete reads.
- The stack still scrapes for itself on start and every
  `JOBS_REFRESH_HOURS`, unchanged.

## Impact

- `.github/workflows/scrape-jobs.yml`, `backend/app/scraper/snapshot.py`,
  `backend/app/scripts/check_feed.py`, `backend/app/scripts/job_refresh.py`,
  tests `backend/tests/test_job_snapshot.py`, `test_job_refresh.py`.
- `selfhost/docker-compose.yml`, `selfhost/.env.example`,
  `selfhost/NO-PHONE-HOME.md` (one new outbound read: raw.githubusercontent.com,
  only on an empty stack), `selfhost/README.md`.
- Docs: `CLAUDE.md`, `scraper/CLAUDE.md`, `backend/CLAUDE.md`,
  `docs/job-pipeline.md`, `docs/releases.md`.
- No migration.
