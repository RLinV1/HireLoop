## Why

After the company logo change, most cards on the Jobs page still showed initials. The scrape cycle reads a board's logo only when it reads the board, and it rests unchanged and quiet boards for days, so jobs stored before the update kept no logo. Jobs from Simplify's and Jobright's lists name no logo at all, and each round's re-import of those jobs wrote `None` over any logo they had.

## What Changes

- Each `jobs` round ends with a logo backfill: every open job with no logo and no company domain takes one from the board that lists it or that its apply link names (a board page is read once, at most 300 a round), else from the employer's own site in the link, else from another job of the same company.
- An import that names no logo keeps the logo already stored, so a re-import no longer wipes it (or the job's embedding).
- `COMPANY_LOGOS=0` skips the backfill too.

## Impact

- `backend/app/scraper/logo_backfill.py` (new), `app/scripts/job_refresh.py`, `app/scripts/import_jobs.py`, `tests/test_logo_backfill.py`.
- Docs: `backend/CLAUDE.md`, `docs/job-pipeline.md`, session note.
