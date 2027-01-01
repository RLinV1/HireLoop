# Cover letters

HireLoop's core scope includes storing resumes and tailored cover letters. This
file says what is built and what is planned. Code: `backend/app/routers/cover_letters.py`
(the library, `/applicants/{id}/letters`), `backend/app/routers/pasted_answers.py`
(`GET /applicants/{id}/cover-letters`, the written answers that are letters),
`frontend/src/app/(seeker)/cover-letters/`.

## Built

- **HireLoop writes cover letters as written answers.** When a job form asks for
  a cover letter in a text box, the question is a row in `written_answers` (one
  per application and question, with `job_id` and `name`). The letter comes from
  one of two sources:
  - the user's own Claude, through the connector, using the `cover-letter`
    question type's guide (`backend/app/auto_apply/type_guides/cover-letter.md`:
    four full paragraphs, 300 to 400 words) and the answer checks;
  - a letter the user pastes on the Written Answers page.
- **The extension drafts too, but does not save.** `POST /autofill/draft` writes
  a draft for a written question from the configured model (Ollama or an API
  endpoint) when the user presses **Autofill with HireLoop AI** in the
  question's box. The user edits it there, and it is not stored as a letter.
  The extension asks for no cover letter and never draws a button on a
  cover letter field (it fills one from a saved letter instead).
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
- **Letter files are in the library**, not in `student_documents` (one file per
  kind per user, only `transcript`). See "Built: the cover-letter library".

## Built: the cover-letter library

A new letter whose name another document of the user has is numbered
(`resume.md`, "Document names").

The backend part is built (migration `d5a8f2c1e703`, table `cover_letters`).
The frontend and extension parts are built against the contract below.

- **One table, `cover_letters`**, holds every letter the user keeps: `source`
  is `upload` (a file), `own` (typed or pasted), `ollama` (the stack's local
  model wrote it) or `claude` (the user's own Claude wrote it over MCP).
  `status` is `ready`, `pending` (waiting for Claude) or `failed` (with
  `error`). `job_id` links a posting (none for a general letter). At most one
  letter per user is `is_default`. RLS on, no policies. Code:
  `backend/app/routers/cover_letters.py`, `services/cover_letters.py`
  (upload reading, hash, downloads, the prompt), `services/letter_writer.py`
  (generate, pending, Claude's save), `queries/cover_letters.py`.
- **Upload.** `POST /applicants/{id}/letters/upload` takes PDF, DOCX or TXT
  under 5 MB, reads its text on the server (pypdf, python-docx), and keeps the
  file in the `Resume` bucket under `<applicant_id>/cover-letters/<uuid><ext>`
  (so Delete Account removes it). The same text twice is 409 (`text_hash`, the
  resume rule; a PDF with no text layer is matched by file hash). At most 20
  uploads (409); typed, written and Claude's letters do not count. Typed or
  pasted letters (`POST .../letters`) stop at 200 (`MAX_OWN`, 409). Both caps
  take the applicant's lock before they count (`queries/applicant_lock.py`),
  so requests sent at once can't pass them.
- **Write a Cover Letter's job list.** "A Saved Job" lists every posting the
  user saved or applied to, open ones first and closed ones marked
  "(closed)": the API still writes from a tracked closed posting. The list is
  read each time the dialog opens. With none, the dialog says so and points to
  the Jobs page or Paste a Posting (an empty picker once left users stuck).
- **Write one inside HireLoop.** `POST .../letters/generate` (and the
  extension's `POST /autofill/cover-letter`). The writer is the user's
  Settings > AI Models choice, or the body's `writer`:
  - `local`: the stack's model (`get_large_llm`, the same path as `/autofill/draft`)
    writes now from the experience bank, the posting and the `cover-letter` type
    guide's order and rules. Counted as one `cover_letter` AI use, only when the
    model answers (`AI_COVER_LETTER_CAP`, default 5 a day; `AI_COVER_LETTER_SHARE`,
    default 0.1). 429 at the cap, 502 with a readable message when the model is
    down (no row kept). The model sees placeholders for private details; the
    saved letter has the real ones put back.
  - `claude`: a `claude_requests` row (no questions, `wants_cover_letter`) and a
    `pending` letter linked by `claude_request_id`. The user's Claude finds it with
    `get_pending_questions`; `save_cover_letter` fills the letter. A pending
    letter whose request was taken back or passed a day shows `failed`.
- **`save_cover_letter` also saves to the library.** One letter per request: it
  fills the pending row, or makes a new `claude` letter for a form sent from
  the extension (linked to the listed posting at that page address when there is one).
- **Edit.** `PATCH .../letters/{id}` renames, edits the text (sets `edited`),
  links or unlinks a job, and sets the default (clearing the user's others).
  A letter not `ready` takes no text edit and cannot be the default.
- **Download.** `GET .../letters/{id}/download?format=txt|docx|pdf|original`.
  DOCX is one plain page (python-docx). PDF is the letter set in Jake's
  template through the resume renderer's Tectonic (`services/resume_render`);
  without the Tectonic binary the answer is 501 with a clear message.
  Margins are 1 inch, then 0.75 and 0.5 only when the letter would need a second
  page. A letter with HireLoop's header (`_has_header`) shows the name in bold.
  `original` is the uploaded file as it was (uploads only; 404 otherwise).
- **The extension.** `GET /autofill/cover-letter?page_url=&company=&title=&job_id=`
  answers `{letter, match}`: a ready letter for the job (posting id, else page
  address, else same company and title ignoring case; `match: "job"`), else the
  default letter (`"default"`), else null. `GET /autofill/cover-letter/{id}/file?format=pdf|docx|txt`
  gives the bytes for a file field.

### The contract (shared by the three parts)

`Letter` is `{id, name, source, status, error, text, job_id, company, title,
page_url, filename, has_file, is_default, edited, created_at, updated_at,
job: {id, company, title, url, logo_url} | null}`. Routes are in the router's
docstring (`backend/app/routers/cover_letters.py`).

**A letter the local model writes is laid out like a career office's
template** (`cover_letters.framed`): the user's name and contact line (the
profile's contact email, else the sign-in one), the
date, "Hiring Manager" and the company, "Dear Hiring Manager,", the body, then
"Sincerely," and the name. The model writes only the body, 300 to 400 words in
four full paragraphs (`cover_letters.WORDS`); a greeting or sign-off it writes
anyway is taken off (`letter_body`). A body under 250 words (`SHORT`) is asked
for once more, and the body nearer the range is kept. The Write dialog takes an
optional word limit (`max_words`, 100 to 800, local model only): the body then
runs from three quarters of the limit up to it, and one more than a tenth over
is asked for again. Raymond asked for this on
2026-12-12, when a 4B model's letter came out around 200 words with no sign-off.

**A local letter is checked for invented facts** (`auto_apply/truth.py`, plain
code). The model once turned "50 weekly users" into "five thousand". The body
is checked against the applicant's bank, profile, notes, and a base letter they
wrote or edited (not an unedited model letter, which would pass its own
inventions). The posting, company and title may be named, but the posting
proves no number or name in a sentence about the applicant's own work. With
claims, the model is asked once more (at most three calls a letter); the second
body is kept only with fewer claims at a usable length. `Letter.claims` is
computed on every read of a ready `ollama` letter, so editing a claim out
clears it. Pasted posting text, notes and the base letter are not stored: a
letter with no linked posting lists numbers and names only from sentences about
the applicant's own work, and a number that came only from the notes is listed
on read. Claude's letters are not checked here. Numbers in words and K, M, B are
read only for letters and notes; written answers and the answer bank check
digits as before. In a sentence about the applicant's own work, the posting
proves nothing unless "your", the employer's team ("join a team", never "I led a
team") or the company's name stands between the first-person verb and the claim. Vague amounts ("thousands of users", "many
teams", "half a million" against "500,000") are not caught or not compared.

Two small limits of the first version: the `claude` writer ignores
`base_letter_id` and `notes` (a Claude request carries only the posting), and
the local model's list of missing facts is not returned (a model that can write
nothing is a 502 that names what it needs).

## Planned

1. **Record which letter went with each application.**
   `job_applications.sent_cover_letter_id`, nullable, as `sent_resume_id` is for
   resumes, set when the user marks an application applied or when a batch tab's
   letter is submitted. The Tracker and the application's page show it beside the
   sent resume.

## Decisions

These were open; they are answered.

1. **Who writes:** both. The user's writer setting (Settings > AI Models,
   `ai_preferences.writer`) picks: `local` is the stack's local model, writing
   now; `claude` is a pending request the user's own Claude fills over MCP. No
   API keys anywhere.
2. **Edits:** allowed. Editing a written letter sets `edited`. (The written
   *answers* page still clears its plan and claim check on edit; the library
   keeps no plan.)
3. **General letters:** allowed (`job_id` null), and one may be the default,
   used when no letter exists for a job.
4. **Download formats:** TXT, DOCX, PDF and the original upload. PDF reuses the
   resume renderer's Tectonic with Jake's template, not a separate letter
   template.
5. **Uploaded letters per user:** 20 (resumes allow 5).
