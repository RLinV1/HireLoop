# 2026-12-31: Gmail codes ask Google only once

## What changed

- `gmail_connections.can_read` (migration `b7d3e9f1a426`) saves whether the stored Google sign-in may read Gmail. `PATCH .../gmail {read_codes: true}` checks it. It used to check `read_replies`, a switch the live site does not offer, so codes could never be turned back on without Google.
- A 400 or 401 for the token, or a 401 or 403 from Gmail, during a code check clears it (`GmailPermissionLost`). A Google outage or a rate limit (403 with `...LimitExceeded`) does not.
- `gmail_codes.setting` says on only with `can_read`, so the extension's box unticks when Google takes the permission back (Raymond's ask).
- Settings shows Connect while the permission is missing, and a switch once it is there.

## Migration

It sets `can_read` for Google accounts with codes or suggestions on. Someone connected with codes off at that moment must press Connect once more: nothing saved says what Google allowed.

## Left

Not tried with a real Google account.
