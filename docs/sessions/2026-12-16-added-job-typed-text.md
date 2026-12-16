# 2026-12-16: each student sees their own text on an added job

Found in the 2026-12-16 audit. Branch `fix/added-job-typed-text`.

## What changed

Two students who add the same link share one `job_postings` row whose
`company_name` and `title` are the first student's typing. The tracker already
read each student's own text (`postings.typed_text`); these readers didn't and
now do: `auto_apply/queries.py` (unanswered, answered, text answers, sent plans,
saved and one-off answers, `fetch_posting_text`, which now takes the applicant),
`auto_apply/briefs.py` `_applying`, `services/gmail.py` `notify_job`,
`services/letter_writer.py` and `routers/connections.py`. New helpers:
`postings.own_application` (outer-join clause) and `postings.seen_text` (for a
loaded `Job_Post`).

## Decisions

- `seen_text` reads the posting's own text for anything that isn't an added
  job, so listed postings read as before and test stand-ins still work.
- The added job's logo and company website stay the first student's (the logo
  route only serves an image). Left as a note.

## Left

- A shared Company_Brief is still keyed by company name, which a student types
  for their own added job. That was already true; this change only stops one
  student's text from picking another student's research.

## Pick up

`backend/tests/test_added_job_text_seen.py` shows the two-student setup.
