# Admin page and waitlist

## What changed
- `/admin`, from the profile menu: Users, Waitlist, Admins and App Health.
- An invite-only site shows Join the Waitlist in place of its sign-up buttons.
- Approving a request lets that email sign up at once and sends one email.

## Decisions and why
- `HIRELOOP_ADMINS` holds the main admins. Only they make, revoke or delete an
  admin; the admins they make handle users and the waitlist (Raymond,
  2026-12-25).
- App health and the error reports stay with the main admins: reports hold
  people's emails and files. The admins they make get Users and Waitlist only.
- Changing an account's email drops the old address's approval, or one approval
  could make any number of accounts.
- People confirm their email before they wait on the list (Raymond,
  2026-12-25), so no one joins as someone else. Unconfirmed requests have their
  own list; the oldest go past 5,000, so a flood can't close the form.
- The API writes no access log, as the edge does not: query strings held
  admins' user searches.
- `SIGNUP_ALLOWED_EMAILS` still turns invite-only on. An open site shows its
  normal sign-up buttons and has no waitlist.
- The approval stays after the sign-up, because a lost confirmation email is
  asked for by signing up again. The list hides people with an account, and
  deleting an account deletes its row.
- Approval emails use `SMTP_*`, the server Auth already uses, not SES, so
  setting SMTP does not turn job alerts on.

## Left to do
- The live site needs the main admin's email in `HIRELOOP_ADMINS`.
- The live site's Turnstile site key is set as `TURNSTILE_SITE_KEY`. Its secret
  key still has to go into the `.env` before the first deploy, and a real token
  has to pass once and be refused when replayed. Without the check, ten
  addresses can use up the day's 50 confirm emails; later requests are kept as
  Unconfirmed.
- Not seen in a running app: this machine runs no local servers for now.

## Pick up
`backend/app/routers/admin_accounts.py`, `backend/app/routers/waitlist.py`,
`frontend/src/app/(seeker)/admin/`, `frontend/src/app/(landing)/waitlist-button.tsx`.
