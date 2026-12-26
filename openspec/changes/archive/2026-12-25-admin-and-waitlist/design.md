## Context

`HIRELOOP_ADMINS` was the only source of admins, and `SIGNUP_ALLOWED_EMAILS`
the only invite list. Both need a restart to change.

## Decisions

- **Owners stay in the environment.** An owner cannot be locked out by another
  admin or by a bad row. Promoted admins are a flag on the profile row, read on
  every request, so a revoke works at once.
- **The API enforces every rule.** The page hides a button the caller may not
  use, and the API refuses the same call.
- **An approval lasts until the account is deleted.** Signing up again is the
  only way to a second confirmation email, so spending the approval at sign-up
  would lock out someone whose email got lost. The page hides people who have
  an account. Deleting the account deletes the request with it.
- **The public form never says whether an email is known.** A repeated email
  gets the same answer and does not change the first request.
- **The approval commits before the email.** A mail failure leaves the person
  approved, and the page offers Send Again.
- **Admins do not see resumes, answers or application details**, only counts.

## Risks

- One sender could fill the day's total of requests. Turnstile guards the form
  when its keys are set, and each address has its own smaller cap.
