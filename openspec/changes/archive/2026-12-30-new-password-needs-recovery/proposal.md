## Why

`/login/new-password` set a new password for any signed-in session. Settings > Sign-In & Security asks for the current password before a change, but anyone holding a session (a shared computer left signed in, a copied cookie) could open `/login/new-password` and set one without it, then lock the owner out.

## What Changes

- `/login/new-password` and its action accept only a session that an email link opened in the last 30 minutes, read from the token's signed `amr` claim (`recovery` or `otp`).
- A signed-in visitor without such a session is sent to Settings > Sign-In & Security; the action refuses with "Your reset link has expired".

## Impact

- `frontend/src/lib/recovery-session.ts` (new), `frontend/src/app/login/new-password/`.
- No API, database or app change. The phone and desktop apps open reset links in the browser, so they are unaffected.
