# 2026-12-16: Guesses sent at once passed the sign-in brake

Raymond: "Keep working on auditing and fixing any problems with hireloop", "Fix or improve anything and open prs".

## What we found

- `/autofill/session` and `PUT /applicants/{id}/gmail/app-password` checked their `FailedAttempts` brake, awaited the other side, and counted a refusal only after it answered. Tries sent at once all passed the check.

## What changed

- `FailedAttempts.begin` (count the try when it starts) and `forgive` (take one back). Both routes check, then begin, with no `await` between.
- A sign-in that works clears the email (as before) and forgives its own try on the address count; one that can't reach Supabase, or raises, is forgiven on both. An app password refusal keeps its count; a missing key or any other error is forgiven.

## Checked

- `test_rate_limit.py`, `test_autofill_helper_unit.py`, `test_gmail.py`: 75 pass. Without the route changes, the two at-once tests fail (six and five tries all reached the other side). Full backend suite: 4172 passed, 144 skipped. `ruff check .` passes.
