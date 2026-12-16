## Why

The 2026-12-16 audit of the backend found three small gaps where a request got a 500 or had no limit:

- `POST /applicants/{id}/gmail/test` sent a test email every time it was called, with no daily cap. `/gmail/notify` stops at `GMAIL_NOTICE_DAILY_CAP`; a loop on `/test` made the applicant's own Gmail send without end.
- `POST /apply-app/profile/upload` crashed with a 500 when `profile.answered_questions` was a list, a string or a number, because the route reads it as a mapping.
- `PATCH /site-accounts/{id}` checks for a duplicate email before it commits, but two edits at once could both pass the check, and the unique index's error came back as a 500. The create route already turns that error into a 409.

## What Changes

- A new daily cap kind, `gmail_test`, with `GMAIL_TEST_DAILY_CAP` (10). Past it the test route answers 429 with "You've sent a lot of test emails today. Try again tomorrow.", which the Settings page shows as is.
- `ProfileUpload` refuses an `answered_questions` that isn't a mapping (422).
- The site account edit catches `IntegrityError` and answers 409 with the create route's message.

## Impact

- `backend/app/services/daily_caps.py`, `config.py`, `routers/gmail.py`, `schemas/apply_app.py`, `routers/site_accounts.py`, `routers/CLAUDE.md`, `docs/gmail-notifications.md`, and tests in `test_gmail.py`, `test_apply_app.py`, `test_site_accounts.py`.
- No migration: `daily_counts.kind` is a string column. The Gmail cap and the upload check have no OpenSpec capability of their own, so only the sign-in rule is a spec delta.
