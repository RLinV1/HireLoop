# 2026-12-30: website sign-in and small bugs from the audit

What changed: Gmail's finish route sends a signed-out browser through `/login?next=` and back with Google's code and state (`GMAIL_FINISH_PATH` in `lib/sign-in-next.ts`); `/login` follows an allowed `next` when already signed in; Forgot Password reports a 429 or 5xx from the auth service; Swipe ignores arrow keys that a menu, list box or tab row handled; a Tracker bulk Undo says how many rows it couldn't put back.

Decisions: the Gmail finish path is safe in `signInNext` because the API refuses a state started from another account, so a crafted link can't connect someone else's Gmail. The `?gmail_error=` line on Settings still shows the API's text from the address (React escapes it); turning it into fixed codes would lose the API's specific advice, so it is filed as an improvement instead.

Left: check the Gmail connect from a phone on the live site after deploy.
