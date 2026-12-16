## Why

A link that two students add by hand is one job posting (ADR 0008), and that posting's company and title are the first student's typing. Each student's own typing lives on their application, and `postings.typed_text` exists to show it. The tracker used it, but several other readers took the posting's columns directly. So student A could add a link with any company and title (up to 200 and 300 characters, including text written to steer an AI model), and student B, who later added the same link with their own text, got A's text in their Gmail notices, the Written Answers and Cover Letters pages, saved answers, the AI drafts' posting text, cover letters, the connections page and note, the people search prompt, and the company brief their Claude researches.

## What Changes

- New `postings.own_application(applicant_id)` (the outer-join clause) and `postings.seen_text(session, applicant_id, job)` (a loaded posting's company and title as this student sees them).
- `auto_apply/queries.py`: `fetch_unanswered`, `fetch_answered`, `fetch_text_answers`, `fetch_sent_plans`, `fetch_saved_answers`, `fetch_one_off_answers` select `typed_text`; `fetch_posting_text` takes the applicant and reads `typed_text` (all six callers in `written.py` pass it).
- `auto_apply/briefs.py` `_applying`: the company and title that pick and seed a brief are the student's own.
- `services/gmail.py` `notify_job`, `services/letter_writer.py` (`generate`, `views`), `routers/connections.py` (job connections, the note, the people search): `seen_text`.

## Impact

- Backend only; no schema change. Listed postings read exactly as before.
- Not changed: an added job's logo and company website still come from the first add (`added_logos`); the logo route only serves an image, so this is noted, not fixed here.
- Tailoring, `tailored_postings` and the connector's pending tailoring read listed postings only, so they are unaffected.
- Tests: `backend/tests/test_added_job_text_seen.py` (all five fail on `main`).
