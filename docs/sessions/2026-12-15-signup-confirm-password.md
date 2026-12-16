# 2026-12-15: Password typed twice at sign-up

**What changed.** The sign-up form has a Confirm Password box. The form and
its server action both refuse two passwords that differ, before any account is
made. `POST /auth/signup` now answers `confirmation_sent`, so the page after
sign-up says "Check Your Inbox" only when the server sends a confirmation
email. With `AUTH_AUTOCONFIRM=true` it says the account is ready instead.

**Decisions.** `confirmation_sent` follows the server's setting, never whether
the email address already has an account, so the reply does not tell anyone that
an address is taken.

**Learned.** With `AUTH_AUTOCONFIRM=true` no email is sent, so nothing arrives
in Mailpit. The old page told people to look for one anyway.

**Left.** Nothing for this change.
