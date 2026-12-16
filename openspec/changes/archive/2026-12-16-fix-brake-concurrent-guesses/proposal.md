## Why

The 2026-12-16 audit found that the brakes on password guessing counted a failure only after the answer came back. `/autofill/session` checks its per-email and per-address counts, waits for Supabase Auth, and only then counts a refusal; `PUT /applicants/{id}/gmail/app-password` does the same around Gmail's login. Guesses sent at once all pass the check while the first is still out, so the 5-per-email brake allowed as many guesses as a caller could send in parallel.

## What Changes

- `FailedAttempts.begin(key)` counts a try as failed when it starts, and `forgive(key, at)` takes it back. `failed` now calls `begin`.
- The sign-in route begins both counts before calling Supabase. A sign-in that works clears the email's count (as before) and forgives its own try on the address count. A try that never reached Supabase (502) or raised is forgiven on both.
- The Gmail app password route begins its count before the login. A refusal keeps it; a missing key (503) or any other error forgives it.

## Impact

- `backend/app/services/rate_limit.py`, `routers/autofill.py`, `routers/gmail.py`, `backend/CLAUDE.md`, and tests in `test_rate_limit.py`, `test_autofill_helper_unit.py`, `test_gmail.py`.
- The limits stay the same: 5 per email and 30 per address per 15 minutes, 5 Gmail refusals per applicant per 10 minutes.
