# 2026-12-10: cover letter library, tailoring and extension use

Built the "Planned" steps of `docs/cover_letters.md`: users can upload, type,
write, edit, download and reuse cover letters, and the extension fills them.

## What changed
- **Backend.** New table `cover_letters` (migration `d5a8f2c1e703`, after
  `c4d9e1a7b602`; RLS on, no policies; unique indexes for one default letter
  per user, one letter per Claude request, one upload per `text_hash`).
  Routes under `/applicants/{id}/letters`: list, upload (pdf/docx/txt, 5 MB,
  20 files, 409 on the same file twice), create, generate, get, patch,
  delete, download (`txt`, `docx`, `pdf` through Tectonic and Jake's layout,
  501 without Tectonic, `original` for uploads). Code:
  `routers/cover_letters.py`, `services/cover_letters.py`,
  `services/letter_writer.py`.
- **Writing a letter.** The writer from Settings > AI Models decides.
  `local`: the large model (same as `/autofill/draft`) writes now from the
  experience bank, the posting and the `cover-letter` type guide; private
  details are placeholders that the server fills back in. New daily limit
  `AI_COVER_LETTER_CAP` (5) / `AI_COVER_LETTER_SHARE` (0.1). `claude`: a
  `claude_requests` row with no questions and `wants_cover_letter`, plus a
  `pending` letter; the MCP tool `save_cover_letter` fills it. Letters from
  the extension's Ask Claude land in the library too. A pending letter older
  than a day shows as `failed`.
- **Extension.** `GET /autofill/cover-letter` finds a letter (job id, page
  URL, company and title, then the default). A text box gets its text
  (marked for review); a file field gets the PDF, then Word, then text. With
  no letter, the panel offers Write a cover letter (local fills at once;
  Claude polls up to 10 minutes and inserts only when the user presses Use).
- **Web.** The Cover Letters page holds the library above the older written
  answers: Upload, New Letter, Write for a Job, view, edit, rename, set
  default, download, delete, type filter, search; polls while a letter is
  pending. A job page has Write Cover Letter.
- Fixed on the way: a leftover merge marker in `extension/README.md` and a
  ruff error in `services/ats_score.py`, both already on `main`.

## Decisions and why
- Both writers, picked by the user's AI Models setting, so no API keys.
- Edits allowed (`edited` flag); general letters allowed; one default.
- The Claude path ignores `base_letter_id` and `notes`: a Claude request
  carries only the posting.

## What is left
- Not run on a live stack or in a browser. Backend DB tests ran on a stand-in
  schema (sandbox Postgres has no pgvector): the new tests passed (66). Run
  `uv run pytest tests/test_cover_letters.py tests/test_hireloop_mcp.py` on a
  real pgvector database, and `npm run test:e2e` / `test:personas` in
  `extension/` on a running stack.
- Downloads go through a server action with the 10 second read limit; if a
  Tectonic PDF takes longer, move it to a route handler under `app/api/`.
- No "sent cover letter" per application yet (step 2 of the old plan:
  `job_applications.sent_cover_letter_id`).

## How to pick up
Start the stack (the `migrate` service applies `d5a8f2c1e703`), open
`/cover-letters`, try each action, then a job page's Write Cover Letter with
both writers, then a mock form with a cover letter field in the extension.
