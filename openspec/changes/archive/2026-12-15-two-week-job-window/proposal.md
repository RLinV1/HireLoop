## Why

Raymond found the Jobs page full of very old postings: in the 2026-12-15 snapshot, 81% of the 19,160 postings went up more than two weeks ago. He asked for "only the last 2 weeks jobs", and for students to narrow that further by time ("last 24 hrs, etc").

## What Changes

- The scraper keeps a posting only while it falls in the last 14 days (`shortlist.recent`, `RECENT_DAYS`): by the employer's `posted_at`, else by our `first_seen_at`, and a posting with neither counts as just found. Older ones stay in `jobs.json` but leave `feed.json`, get no page read, and close as `filtered_out`. The window counts back from the run's `scraped_at`.
- The stack's board worker drops a posting its list dates before the window (`worker.read_board_listing`), so it is never described or imported.
- The Jobs page list, its count, Best match, Home's matches and the filter counts show only postings from the last 14 days (`in_window`, `on_jobs_page` in `app/queries/jobs/filters.py`): by `posted_at`, else by `created_at` (first import). A job read by id (the Tracker, auto apply, one job's page) is not held to it.
- Date Posted offers Past 24 Hours, Past 3 Days, Past Week and Past 2 Weeks; `posted_within` takes 1 to 14 days. Home's month and season tiles link to the two week list.
- The snapshot check (`check_feed`) counts only the last snapshot's postings still inside the window, so postings that aged out are no sign of a broken scrape.

## Impact

- `scraper/workit_scraper/shortlist.py`, `__main__.py`, `feed.py`, `scraper/tests/test_recent.py` (new), `scraper/CLAUDE.md`.
- `backend/app/scraper/constants.py`, `scraper/worker.py`, `queries/jobs/filters.py`, `listings.py`, `recommendations.py`, `facets.py`, `routers/jobs.py`, `scripts/check_feed.py`, tests.
- `frontend/src/app/(seeker)/jobs/filter-query.ts` and its test, `home/data.ts`.
- `docs/job-pipeline.md`. The first CLI import after this lands closes most of an existing store's postings as `filtered_out`, so it needs `--allow-mass-close`.
