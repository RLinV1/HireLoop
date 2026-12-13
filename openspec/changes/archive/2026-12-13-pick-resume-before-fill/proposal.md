## Why

Raymond wants to choose, when he runs the extension on a job, which of his resumes it uses: both the file the form attaches and the text the AI reads when it answers the form's written questions. The review panel could already switch the attached file after a fill, but there was no choice before the fill, the AI's drafted answers and Ask Claude always read the whole experience bank, and a resume picked for a job on Auto Apply's Up Next was ignored when the queue opened that job.

## What Changes

- The side panel shows **Resume for this job** above Fill: the applicant's resumes, with the one the tab's form gets selected. A pick is kept for that tab, the same per-tab choice the review panel's switch sets, so the fill attaches it.
- `POST /autofill/draft` takes `resume_kind`, `resume_id` and `page_url` and writes the answer from that resume's entries and skills (named, else the form's own pick, as `GET /autofill/me`). The extension sends the tab's resume with every draft.
- `POST /autofill/claude/requests` takes `resume_kind` and `resume_id` and keeps them on the form (new nullable columns on `claude_requests`, migration `a9d3e6c2f418`). `get_pending_questions` gives Claude each form's `resume` (its name and its own experience), and the answer prompt says to write from it.
- Auto Apply: a job's tab gets the resume picked on Up Next (the application's `sent_resume`) before it is filled.
- One shared service, `backend/app/services/picked_resume.py`, picks the resume and its view of the bank for `/autofill/me`, drafts and Claude.

## Impact

- `extension/src/popup/resume-pick.js` (new), `popup.html`, `popup.js`, `popup.css`, `extension/src/background.js`, `extension/src/queue.js`, `extension/scripts/lint.mjs`, `extension/test/resume-pick.test.js`.
- `backend/app/services/picked_resume.py` (new), `routers/autofill.py`, `routers/claude_requests.py`, `connector/hireloop.py`, `schemas/autofill.py`, `models/claude_requests.py`, `alembic/versions/a9d3e6c2f418_claude_requests_resume.py`, tests.
- `docs/extension-resume.md`, `extension/README.md`.
