# 2026-12-16: each student sees a logo for their own company on an added job

Found in the 2026-12-16 audit, after `fix/added-job-typed-text` (#155). Branch
`fix/added-job-logo`, stacked on #155.

## What changed

Two students who add the same link share one `job_postings` row whose logo and
company domain come from the first add (`added_logos`). #155 showed each
student their own company name, but the logo still matched the first student's
company. New helpers in `services/postings.py`: `typed_logo(column)` (SQL) and
`seen_logo(job, company)` (a loaded `Job_Post`). Both drop the stored logo and
domain on an added job whose company this student typed differently; the job
link's own site (`added_logos.own_site`) is shown instead, or no logo.
Readers: the tracker listing and `fetch_text_answers` in
`auto_apply/queries.py`, and `letter_writer._job_view`.

## Decisions

- Company names are compared trimmed and case-insensitive, so "acme" and
  "Acme " still share the first add's logo.
- Falling back to the link's own site, not to a catalog lookup by the typed
  name, keeps this change small and avoids a new query per row; the tracker
  already had that fallback for added jobs with no logo.

## Checks

- `backend/tests/test_added_job_text_seen.py`: 8 passed; the 3 new tests fail
  without the change.
- Full backend suite: 4175 passed, 144 skipped. `ruff check .` passes.
