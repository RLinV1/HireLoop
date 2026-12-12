## 1. Sign-in errors

- [x] 1.1 Test and add `lib/api-answer.ts`: `reach`, `readAnswer`, `signInAccount`, `errorMessage`
- [x] 1.2 Share the OAuth finish's local sign-out as `lib/sign-out-here.ts`
- [x] 1.3 Password sign-in: read `/auth/me` with `readAnswer`, sign out on every failure
- [x] 1.4 Signup and Choose Account Type: an unreachable API is a message on the form
- [x] 1.5 New password: an unreachable `/auth/me` goes to `/home`

## 2. Jobs session at sign-out

- [x] 2.1 Test and add `clearJobSession()` and `JOB_SESSION_KEYS` with a fake sessionStorage
- [x] 2.2 Call it beside `clearLocalDrafts()` at Sign Out, Delete Account and the login page's mount

## 3. Create Event at 23:45

- [x] 3.1 Move the time helpers to `event-times.ts` and test them
- [x] 3.2 A start with no later quarter gets no end; the End field handles an empty list
- [x] 3.3 Send an end only when it is after the start

## 4. Docs

- [x] 4.1 `frontend/CLAUDE.md`, `frontend/docs/auth.md`, `docs/email_tracker.md`
- [x] 4.2 Session note
