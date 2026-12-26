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
- Waitlist limits count per address and per network, with a high total, because
  a total of 200 a day let 40 addresses shut everyone out.
- `SIGNUP_ALLOWED_EMAILS` still turns invite-only on. An open site shows its
  normal sign-up buttons and has no waitlist.
- The approval stays after the sign-up, because a lost confirmation email is
  asked for by signing up again. The list hides people with an account, and
  deleting an account deletes its row.
- Approval emails use `SMTP_*`, the server Auth already uses, not SES, so
  setting SMTP does not turn job alerts on.

## Left to do
- The live site needs the main admin's email in `HIRELOOP_ADMINS`.
- The API's access log shows an admin's user search (`?q=`).
- A botnet across 250 networks can still fill the waitlist's day; Turnstile
  keys would stop it.
- Not seen in a running app: this machine runs no local servers for now.

## Pick up
`backend/app/routers/admin_accounts.py`, `backend/app/routers/waitlist.py`,
`frontend/src/app/(seeker)/admin/`, `frontend/src/app/(landing)/waitlist-button.tsx`.
