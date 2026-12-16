## Why

A link that two students add by hand is one job posting, and its logo and company website come from the first student's add (`added_logos`). After #155 each student sees the company name they typed, but the logo beside it still matched the first student's company. So student B, who added a Lockheed Martin link as "Lockheed Martin" after student A typed it as "Acme Careers", saw Acme's logo next to their own company name on the tracker and the Cover Letters page, and on each cover letter's view.

## What Changes

- New `postings.typed_logo(column)` for SQL readers: on an added job whose company this student typed differently from the posting's, the logo and domain read as empty, so the existing fallback finds the employer's own site from the job link instead.
- New `postings.seen_logo(job, company)` for a loaded posting: the same rule, falling back to `added_logos.own_site(apply_url)`.
- `auto_apply/queries.py`: the tracker listing (`_applications`) and `fetch_text_answers` read `typed_logo`; the listing's existing own-site fallback fills the gap.
- `services/letter_writer.py` `_job_view`: `seen_logo`.

## Impact

- Backend only; no schema change. Listed postings, and added jobs where a student typed the same company as the posting, read exactly as before.
- Stacked on #155 (`fix/added-job-typed-text`), which adds `typed_text` and `seen_text`.
- Tests: three new tests in `backend/tests/test_added_job_text_seen.py` (all three fail without the change).
