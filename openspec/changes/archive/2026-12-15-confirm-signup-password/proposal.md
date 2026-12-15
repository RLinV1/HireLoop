## Why

Sign-up asked for the password once, so a typo locked people out of a new
account until they reset it. The page after sign-up also always said "Check Your
Inbox", even on a HireLoop that sends no confirmation email
(`AUTH_AUTOCONFIRM=true`), where people waited for a link that never came.

## What Changes

- Sign-up asks for the password twice and refuses two that differ, on the form
  and in the server action.
- `POST /auth/signup` answers `confirmation_sent`: true when a confirmation
  email is needed, false when the stack confirms accounts itself. The answer is
  the same for an email that already has an account, so it gives nothing away.
- When no email is sent, the page after sign-up says to sign in.

## Impact

- `frontend/src/app/signup/`, `backend/app/routers/auth.py`,
  `backend/app/schemas/auth.py`
- No migration.
