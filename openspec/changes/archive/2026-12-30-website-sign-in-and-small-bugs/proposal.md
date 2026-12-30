## Why

The 2026-12-30 audit found small website bugs: Gmail's Google consent was lost when the browser that came back from Google wasn't signed in (every phone and desktop user, whose Google sign-in opens in the system browser), `/login?next=` ignored `next` for a visitor already signed in, Forgot Password said "sent" even when the email couldn't be sent, Swipe's arrow keys fired through open menus, and a failed bulk Undo on the Tracker looked like it worked.

## What Changes

- The Gmail finish route sends a signed-out browser through Sign In and back with Google's code and state (`signInNext` allows that one path).
- `/login` follows an allowed `next` for a visitor already signed in, as `/signup` does.
- Forgot Password says "We couldn't send the email right now" on a rate limit or a mail server error, still never saying whether an account exists.
- Swipe ignores arrow keys a menu, list box or tab row handled.
- A Tracker bulk Undo that fails for some rows says how many couldn't be put back.

## Impact

`frontend/` only. No API or app change.
