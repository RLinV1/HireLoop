## 1. Workflow

- [x] 1.1 Publish `feed.json.gz` as a one-commit, force-pushed `job-postings` branch; drop the pull request step and `pull-requests: write`
- [x] 1.2 Compare with the last published snapshot (first run: `main`'s copy); skip the push when unchanged

## 2. Stack

- [x] 2.1 `parse_feed` reads gzipped or plain JSON; `check_feed` takes either
- [x] 2.2 `JOBS_SNAPSHOT_URL` default points at the `job-postings` branch
- [x] 2.3 Restore `main`'s `backend/data/feed.json` to the 6 MB copy

## 3. Tests and docs

- [x] 3.1 `tests/test_job_snapshot.py`: a gzipped snapshot
- [x] 3.2 `scraper/CLAUDE.md`, `backend/CLAUDE.md`, `docs/job-pipeline.md`, `docs/releases.md`, `selfhost/`, session note
