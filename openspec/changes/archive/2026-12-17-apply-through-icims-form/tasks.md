## 1. Scraper

- [x] 1.1 Keep a Jibe row's direct iCIMS form as `form_url` in `scraper/workit_scraper/providers/systems/jibe.py` (https `icims.com` only, never an internal site)
- [x] 1.2 Carry `form_url` through `Job`, `Role` and the feed
- [x] 1.3 Tests in `scraper/tests/test_more_providers.py` and `scraper/tests/test_feed.py`

## 2. Backend

- [x] 2.1 Add the nullable column `job_postings.form_url` and its index (migration `a4d8f1c6e2b7`), and clear the Jibe boards' fingerprints
- [x] 2.2 Store it in the import (`backend/app/scripts/import_jobs.py`) and in the feed schema
- [x] 2.3 Use it in `FORM_URL` (`backend/app/queries/jobs/filters.py`) when its host is a supported hiring system
- [x] 2.4 Match a page on that form to its posting (`backend/app/queries/autofill.py`)
- [x] 2.5 Tests in `backend/tests/test_import_jobs.py`, `test_job_board_links.py` and `test_autofill_resumes.py`

## 3. Docs

- [x] 3.1 Update `scraper/docs/providers.md`, `docs/job-pipeline.md`, `docs/job_posting.md`, `scraper/CLAUDE.md` and `backend/CLAUDE.md`
- [x] 3.2 Add the session note in `docs/sessions/`
