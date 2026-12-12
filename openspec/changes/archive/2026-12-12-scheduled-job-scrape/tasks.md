## 1. Workflow

- [x] 1.1 `.github/workflows/scrape-jobs.yml`: every 6 hours and by hand, the scraper CLI with its store in the Actions cache
- [x] 1.2 `app.scripts.check_feed`: parse, non-empty, at least half the committed postings
- [x] 1.3 Open and merge a `chore(data): refresh job postings` pull request from `chore/job-postings-refresh`

## 2. Stack

- [x] 2.1 `app/scraper/snapshot.py`: `load` (download, else bundled), `seed` (empty stack only), `sweep`
- [x] 2.2 `job_refresh`: seed before the first round, sweep each round
- [x] 2.3 `JOBS_SNAPSHOT`, `JOBS_SNAPSHOT_URL` in Compose, `.env.example`, `NO-PHONE-HOME.md`

## 3. Tests and docs

- [x] 3.1 `tests/test_job_snapshot.py`, `tests/test_job_refresh.py`
- [x] 3.2 `CLAUDE.md`, `scraper/CLAUDE.md`, `backend/CLAUDE.md`, `docs/job-pipeline.md`, `docs/releases.md`, `selfhost/README.md`
- [x] 3.3 Session note
