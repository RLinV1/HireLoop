## Why

Many employers list their iCIMS jobs on their own careers site (a Jibe site, with addresses such as `?icims=1`). Auto Apply refused them: about 2,821 of the roughly 4,460 refused postings in the test stack, from 83 companies. The site's own job list names the direct iCIMS form (`https://<tenant>.icims.com/jobs/<id>/login`), and the scraper dropped it.

## What Changes

- The scraper keeps that form as `form_url`: an https `icims.com` form only, never an internal-employee site. The feed carries it and the import stores it in the new nullable column `job_postings.form_url` (migration `a4d8f1c6e2b7`, which also clears the Jibe boards' fingerprints so their next read fills the column).
- The form address Auto Apply opens (`FORM_URL`) uses `form_url` when its host is a supported hiring system.
- The extension's resume and ATS score lookup matches a page on that form to its posting.
- `apply_url` does not change, so no posting or application is duplicated.

## Impact

- `scraper/workit_scraper` (Jibe reader, `Job`, `Role`, the feed), `backend/app` (model, import, `FORM_URL`, `posting_for_page`) and one Alembic migration. The migration adds only a nullable column and an index; the stack's `migrate` service applies it.
- Docs: `scraper/docs/providers.md`, `docs/job-pipeline.md`, `docs/job_posting.md`, `scraper/CLAUDE.md`, `backend/CLAUDE.md`.
