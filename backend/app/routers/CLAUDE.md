# CLAUDE.md — routers

The API's endpoints. Each file is one domain with one `APIRouter()`,
registered in `app/main.py` with `app.include_router()`. A router's module
docstring is the reference for its endpoints, query parameters and response
shapes. Keep it current when a route changes. Loads on top of `../../CLAUDE.md`.

## Rules

- **Protected routes depend on `get_current_account`** (`app/deps.py`).
  Company-scoped ones use `get_company_member`, admin ones `get_owner`;
  `get_admin` also lets in promoted admins, for users and the waitlist only.
  Identity comes from the token, never from a path parameter or body field.
  A path with an `applicant_id` is checked against the token's account before
  anything else runs (`assert_applicant_owns`, `owned_applicant`).
- **A public route that reads a token when one is sent** depends on
  `get_signed_in_applicant_id`. It never answers 401: a missing, expired or
  company token gets the public answer. Never use it to authorize a write.
- **A route stays the HTTP layer:** parameters, dependencies, auth checks and
  status codes. SQL goes in `app/queries/`, pure logic in `app/services/`.
  `jobs.py` over `queries/jobs/` is the model. A test stands in a query where
  the route imports it.
- **Database access is `Depends(get_session)`**, one session per request.
  The router commits; services only flush.
- **Blocking work uses `asyncio.to_thread`:** the Storage SDK is synchronous
  and image decoding is CPU-heavy. Pass the callable and its arguments
  separately: `await asyncio.to_thread(fn, a, b)`.
- **Validate at the boundary.** Check file type and size before any upload or
  database write. Read with `file.read(MAX_SIZE + 1)` so an oversized file is
  never loaded whole. Size-cap client JSON that is stored as given, and give
  a repeated form or query field a most (`Query([], max_length=N)`, or a check
  in the body for a `Form` list). Keep an upload's name with
  `stored_files.upload_name`: no folder path, no control characters, at most
  255 characters. A new document's name goes through
  `document_names.free_name`, which numbers one the applicant already has
  (`docs/resume.md`, "Document names"). A resume's facts are never client-supplied: the upload is
  read on the server.
- **A cap counted before an insert takes a lock first.** Count-then-insert
  lets requests sent at once all see room (8 of 8 passed a cap of 3 in
  `test_requests_sent_at_once_never_pass_the_open_cap`). Take
  `pg_advisory_xact_lock` on a key from the owner's id before counting, with
  `queries/applicant_lock.py` (`lock_applicant`), as
  `claude_requests.create_request` and the cover-letter routes do; it ends
  with the commit. Every cap on one applicant's rows takes that one lock, so
  a letter's Claude request and the extension's own are counted in turn.
- **A text field that reaches Postgres refuses a NUL byte** (`pattern=r"^[^\x00]*$"`
  or a validator that drops it): Postgres text takes none, and one gives a 500.
- **Clean up on failure.** If the commit fails after a Storage upload, delete
  the orphaned file before returning the error.
- **Storage buckets** are made by the Compose `supabase-buckets` service, not
  by migrations. A new bucket goes in `selfhost/supabase/create-buckets.mjs`.
  A route pointing at a missing bucket answers 502 on the first upload. A
  bucket keyed by the applicant also joins `ACCOUNT_BUCKETS` in `auth.py`.
- **A catch-all path route is registered last** (`GET /jobs/{job_id}`), so
  named paths like `/jobs/facets` match first.
- **A route that calls a model** takes it from `app/services/models.py`,
  checks the daily cap with `app/services/usage.py` and is listed in
  `tests/test_model_sizes.py` (`../../CLAUDE.md`, "The model layer"). A
  draft written with the user's own API key is not counted (`pick_drafter` in
  `autofill.py`).
- **The extension's writes have daily caps** (`app/services/daily_caps.py`);
  a write past one answers 429. A route that sends something outside the stack
  for the extension takes one too: `POST /applicants/{id}/gmail/notify` stops at
  `GMAIL_NOTICE_DAILY_CAP` (100) and answers `{"sent": false}`, like its other
  quiet refusals. The emails `finish` and `fill` send from the user's own
  Gmail take from the same cap (`gmail.notify`), and `finish failed` emails
  only on a move into needs_you: before, a loop on either route sent without
  limit from the user's Gmail. `POST /applicants/{id}/gmail/test` stops at
  `GMAIL_TEST_DAILY_CAP` (10) with a 429 the Settings page shows as is.
  `POST /applicants/{id}/gmail/code` reads the user's Gmail, so it stops at 120
  checks in 10 minutes per applicant (in process, 429 with `Retry-After`).
- **A write that checks for a duplicate before it commits also catches the
  unique index's `IntegrityError`** and answers 409, as `site_accounts.py`'s
  create and edit do: two requests at once can both pass the check.

## Password reveals (`site_accounts.py`)

Every answer that holds a saved job-site password calls `_spend_reveal` (a
cap per student in `services/shared_limit.py`, 429 with Retry-After) and `_audit` (one
`site_account_reveals` row per account). Add both to any new route that
returns a plaintext password. The cap follows the route ("web" 30 and "fill"
150 per 10 minutes), never a request header, because a stolen token can send
any header. The cap slows a thief, it does not stop one. Open: the web app shows only "last shown", not the full
trail; read it from `site_account_reveals`.
