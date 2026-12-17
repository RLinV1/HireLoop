## Why

The service worker asks the server for the applicant's data (`GET /autofill/me`), keeps the answer in its session cache and hands it to the page. If the applicant signed out while that request was still on its way, the answer came back after the sign-out and was written to the cache anyway, and handed to the page. On a shared browser profile, the next page or the next person to sign in could be served the signed-out person's profile. The risk is low to medium: it needs a request in flight at the moment of sign-out. A security review found it on 2026-12-16, and a script proved it.

## What Changes

- Every sign-out (`clearSession`) now adds one to a counter. `bundle` notes the counter before it asks the server. If the counter changed when the answer arrives, the answer is refused with "Sign in from the HireLoop side panel first." and is never cached or returned.
- A test holds the answer back, signs out, then releases it. The caller gets an error with none of the profile in it, nothing lands in the session cache, and the next request is refused too.

## Impact

- `extension/src/background.js` (`clearSession`, `bundle`).
- `extension/test/security.test.js` (new test; the stand-in server can now wait on a promise).
- `extension/README.md` (security rules), `docs/security-audit.md`.
