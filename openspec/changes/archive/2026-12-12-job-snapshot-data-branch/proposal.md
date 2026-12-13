## Why

The first run of the Scrape jobs workflow (2026-12-12) worked, but it landed
an 88 MB `backend/data/feed.json` (18,604 roles) on `main`. That is near
GitHub's 100 MB file limit, every clone and image now carries it, and each run
would add another copy to `main`'s history. Its bot pull request also ran the
OpenSpec and Versions checks, which showed as failed once the branch was
deleted on merge, so Raymond saw a refresh job that looked broken.

## What Changes

- The workflow publishes the feed gzipped (`feed.json.gz`, about 19 MB) on its
  own `job-postings` branch: one commit, force-pushed each run. No pull
  request, no check runs, no release, no history growth on `main`.
- It compares the new feed with the last published one (on the first run,
  `main`'s bundled copy) and skips the push when nothing changed.
- The stack downloads the snapshot from that branch (`JOBS_SNAPSHOT_URL`'s new
  default) and reads it gzipped or plain.
- `main`'s `backend/data/feed.json` goes back to the 6 MB copy (1,096
  postings) as the image's fallback.

## Impact

- `.github/workflows/scrape-jobs.yml`, `backend/app/scraper/snapshot.py`,
  `backend/app/scripts/check_feed.py`, `backend/tests/test_job_snapshot.py`,
  `backend/data/feed.json`.
- `selfhost/docker-compose.yml`, `selfhost/.env.example`,
  `selfhost/NO-PHONE-HOME.md`.
- Docs: `scraper/CLAUDE.md`, `backend/CLAUDE.md`, `docs/job-pipeline.md`,
  `docs/releases.md`, session note.
