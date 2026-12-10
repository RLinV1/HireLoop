# Cover letters

HireLoop's core scope includes storing resumes and tailored cover letters. This
file says what is built and what is planned. Code: `backend/app/routers/pasted_answers.py`
(`GET /applicants/{id}/cover-letters`),
`frontend/src/app/(seeker)/cover-letters/`.

## Built

- **HireLoop writes cover letters as written answers.** When a job form asks for
  a cover letter in a text box, the question is a row in `written_answers` (one
  per application and question, with `job_id` and `name`). The letter comes from
  one of two sources:
  - the user's own Claude, through the connector, using the `cover-letter`
    question type's guide (`backend/app/auto_apply/type_guides/cover-letter.md`:
    four short paragraphs, 200 to 260 words) and the answer checks;
  - a letter the user pastes on the Written Answers page.
- **The extension drafts too, but does not save.** `POST /autofill/draft` writes
  a draft for a written question from the configured model (Ollama or an API
  endpoint). The user edits and inserts it, and it is not stored as a letter.
- **The truth rule applies.** A letter must not state a fact the experience bank
  or the posting does not hold.
- **The Cover Letters tab lists them** (Documents page). `GET
  /applicants/{id}/cover-letters` returns every saved answer whose question type
  is `cover-letter`, with the job's company, title, link and logo, the
  application's stage, `answered_at`, and whether the user wrote it (`own`), newest
  first. The tab is a table: Job, Status (the Tracker's stage badge), Date
  Written and Copy, with a search over the job and the text. A row opens the
  letter read-only with Copy and Open Application.
- **How a written answer is known to be a cover letter.** An answer written
  through the connector carries its plan in `written_answers.review.plan`, whose
  `type` is the question type. A pasted answer has no plan, so its type is
  `question_types.classify(label)` at read time. Neither is a column, so the
  type is read per row in Python (`written.cover_letters`).
- **There are no letter files.** `student_documents` keeps one file per kind per
  user, and its only kind is `transcript`. The extension leaves a form's cover
  letter file field for the user.

## Planned

Each step works without the next.

1. **Upload your own.** A `cover_letters` table: `id`, `applicant_id`, `name`,
   `storage_path` (in the `Resume` bucket under
   `<applicant_id>/cover-letters/<uuid><ext>`), extracted `text` for search and
   preview, a `text_hash` to refuse the same file twice as resumes do,
   timestamps. RLS on with no policies. The `Resume` bucket is already in
   `ACCOUNT_BUCKETS`, so Delete Account removes the files. The tab gains Upload,
   Rename, Download and Delete, and a Type filter (Uploaded, Written by
   HireLoop).
2. **Record which letter went with each application.**
   `job_applications.sent_cover_letter_id`, nullable, as `sent_resume_id` is for
   resumes, set when the user marks an application applied or when a batch tab's
   letter is submitted. The Tracker and the application's page show it beside the
   sent resume. The extension could attach an uploaded letter to a file field.
3. **Write one inside HireLoop.** A Write Cover Letter action on a job's page,
   through the same guide and checks as the connector's. It would be a model call
   counted under a new `AI_*` limit like Tailor's.

## Open questions

1. Who writes in step 3: the configured model, only the user's Claude, or both?
2. May a user edit a written letter in the tab? An edit would clear the plan and
   claim check, as Written Answers does.
3. May a user keep a general letter tied to no job?
4. What is a written letter's download format: PDF in Jake's typeface (a small
   LaTeX template beside `jakes.tex`), plain DOCX, or both?
5. How many uploaded letters per user? Resumes allow 5.
