# 2026-12-16: Three small API gaps

Raymond: "Keep working on auditing and fixing any problems with hireloop", "Fix or improve anything and open prs".

## What we found

- `POST /applicants/{id}/gmail/test` had no daily cap, unlike `/gmail/notify`.
- `POST /apply-app/profile/upload` answered 500 when `answered_questions` wasn't a mapping.
- `PATCH /site-accounts/{id}` answered 500 when two edits raced past the duplicate check; the create route already answered 409.

## What changed

- `Capped.GMAIL_TEST` and `gmail_test_daily_cap` (10). The count is taken in the request's session and committed with the send by `send_and_record`; a 404 (no Gmail) counts nothing.
- `ProfileUpload` checks `answered_questions` (422).
- The edit catches `IntegrityError`, rolls back and answers 409 with the create route's message.

## Checked

- `test_gmail.py`, `test_site_accounts.py`, `test_apply_app.py` against Postgres: 102 pass. With the app changes taken out, the five new tests fail. `ruff check .` passes.
