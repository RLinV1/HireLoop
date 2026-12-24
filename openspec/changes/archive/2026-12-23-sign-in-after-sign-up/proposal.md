## Why

With email confirmation off, sign-up ended on "You Can Sign In Now" and asked
for the same email and password again. It said so even when the email already
had an account, so a person with a new password was sent to a sign-in that
refused it. Password boxes also had no way to see what was typed.

## What Changes

- A stack that sends no confirmation email signs the person in after sign-up.
- When that sign-in fails, the page links to sign-in and says which password to
  use, including when the email already had an account.
- Every password box has a show/hide eye.

## Impact

`frontend/src/app/signup/`, `frontend/src/app/login/actions.ts`,
`frontend/src/lib/password-sign-in.ts` and `frontend/src/components/ui/`.
No API change.
