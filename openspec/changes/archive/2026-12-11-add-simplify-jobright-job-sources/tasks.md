## 1. Read the lists

- [x] 1.1 Parse Simplify's `listings.json` (Software, active, visible, 120 days)
- [x] 1.2 Parse Jobright's README table (company carried down "↳" rows, dates with no year)
- [x] 1.3 Read through `web.get` behind robots.txt; a failed or empty list is not complete
- [x] 1.4 Tests from trimmed real rows (`scraper/tests/test_lists.py`)

## 2. Store and dedupe

- [x] 2.1 Migration `a7c3e9f1b250`: `job_postings.source`
- [x] 2.2 Skip postings a board found (link, posting number, company and title); Simplify before Jobright
- [x] 2.3 Close list postings gone from a whole list (`gone_from_board`) or now on a board (`replaced`)
- [x] 2.4 Keep board feeds from closing list postings; a board import claims a shared link
- [x] 2.5 Tests against real Postgres (`backend/tests/test_job_lists.py`)

## 3. Wire up and document

- [x] 3.1 Run after the board cycle in `job_refresh`; `JOBS_LISTS` switch; a failed step keeps the round
- [x] 3.2 `source` in the API and the job's page
- [x] 3.3 `NO-PHONE-HOME.md`, `.env.example`, Compose, CLAUDE.md files, `docs/job-pipeline.md`, session note
