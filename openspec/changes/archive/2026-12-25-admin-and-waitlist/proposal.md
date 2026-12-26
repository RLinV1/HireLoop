## Why

An invite-only HireLoop lets someone in only when its owner edits
`SIGNUP_ALLOWED_EMAILS` and redeploys. The owner also cannot see who uses it,
share the work with another admin or remove an account.

## What Changes

- An invite-only HireLoop shows **Join the Waitlist** on its home page in place
  of the sign-up buttons. The form asks for an email and a reason.
- Admins approve or decline each request. An approval lets that email sign up
  at once and emails it a sign-up link.
- Admins see every user, with account details and counts, and can delete a
  regular user's account.
- The emails on `HIRELOOP_ADMINS` are the owners. Only an owner makes or
  revokes an admin, or deletes an admin's account. No one can revoke or delete
  an owner in the app.
- The profile menu shows **Admin** to admins only. The page has the tabs Users,
  Waitlist, Admins and App Health.

## Capabilities

### New Capabilities

- `admin-accounts`: who is an admin, what they see and what they may change.

### Modified Capabilities

- `account-signup`: an approved waitlist email may sign up, and the home page
  offers the waitlist on an invite-only HireLoop.

## Impact

- A migration adds `applicant_profiles.is_admin` and `waitlist_entries`.
- The API sends the approval email through the stack's own `SMTP_*` server.
- `HIRELOOP_ADMINS` keeps its meaning for every existing admin page.
