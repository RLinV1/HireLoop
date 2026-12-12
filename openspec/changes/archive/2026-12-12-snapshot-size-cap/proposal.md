## Why

The job postings snapshot grows with the number of open postings (19 MB gzipped
at 18,604 on 2026-12-12). GitHub warns at 50 MB a file and refuses 100 MB, so a
bigger catalog would one day make the publish step fail. Raymond asked for a
measure that truncates the oldest jobs.

## What Changes

- `app.scripts.trim_feed` cuts a feed to a gzipped size limit, dropping the
  oldest postings first (the feed is written newest first, so it keeps a prefix).
- The Scrape jobs workflow runs it with a 40 MB limit before publishing.

## Impact

- `.github/workflows/scrape-jobs.yml`, `backend/app/scripts/trim_feed.py`,
  `backend/tests/test_job_snapshot.py`, `scraper/CLAUDE.md`, `docs/job-pipeline.md`.
