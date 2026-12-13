## Why

A review found three bugs in the Next.js app:

- The password sign-in called `GET /auth/me` after Supabase had set the
  session, with no guard. When the API was down, past the 10 s read limit or
  answered with a body that is not JSON, the action threw: the student saw
  Next's generic error and stayed half signed in. Signup, Choose Account
  Type and the new-password page threw the same way.
- The Jobs page keeps its list, match scores and stages in module memory and
  sessionStorage (`workit:shown-list`, `workit:stage-changes`,
  `workit:feed-pages`, `workit:feed-snapshot`). Sign Out cleared only the
  `workit.draft.` keys, so the next account signed in in the same tab saw the
  last one's scores and stages.
- Create Event gave a start at 23:45 an end of 23:45. The API refuses an end
  that is not after the start (`ends_at <= at`), so the event failed to save.

## What Changes

- `lib/api-answer.ts` (pure, tested): `reach` and `readAnswer` read an API
  call without throwing; `signInAccount` turns `/auth/me`'s answer into the
  account or the message to show. `errorMessage` moves here; `lib/auth.ts`
  re-exports it.
- `lib/sign-out-here.ts`: the local sign-out the OAuth finish used, shared
  with the password sign-in. `lib/oauth-finish.ts` uses both helpers.
- Password sign-in signs the session out on every failure, an unreachable
  API included, and shows "We couldn't reach the HireLoop server". Signup
  and Choose Account Type show that message on the form (no session to sign
  out, or one the page exists to finish). The new-password page goes to
  `/home` when `/auth/me` gives no answer, since the password is saved.
- `clearJobSession()` in `(seeker)/jobs/session-store.ts` drops every jobs
  store in memory and in sessionStorage. `sessionStore` takes only a key in
  `JOB_SESSION_KEYS`. Sign Out (account menu and Settings), Delete Account
  and the login page's mount call it beside `clearLocalDrafts()`.
- Create Event's time helpers move to `(seeker)/applications/event-times.ts`
  (tested). A start with no later quarter gets no end; the End field then
  reads "No end time" and takes no pick, and the form sends an end only when
  it is after the start.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No spec in `openspec/specs/` covers sign-in, the Jobs page's session
or Create Event, so this change sets `skip_specs: true`.

## Impact

- `frontend/src/lib/`: `api-answer.ts`, `sign-out-here.ts`, `auth.ts`,
  `oauth-finish.ts`, `local-drafts.ts` (comment).
- `frontend/src/app/login/`, `frontend/src/app/signup/`: the four actions and
  `login-form.tsx`.
- `frontend/src/app/(seeker)/jobs/session-store.ts`,
  `frontend/src/components/account-menu.tsx`,
  `frontend/src/app/(seeker)/settings/security/`.
- `frontend/src/app/(seeker)/applications/create-event.tsx`,
  `event-times.ts`.
- Docs: `frontend/CLAUDE.md`, `frontend/docs/auth.md`,
  `docs/email_tracker.md`, a session note.
