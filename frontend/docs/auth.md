# Sign-in on the Next side

How password sign-in, signup, email links and OAuth run through this app.
The rules (token handling, cookies, what never goes here) are in
`frontend/CLAUDE.md`, "Auth and the API". The API side is in
`backend/CLAUDE.md`'s Auth section. Read both before you change a sign-in,
signup or OAuth path.

## Password sign-in

`login/actions.ts` checks the password through the API, `POST
/autofill/session`, and stores the session it answers (`startPasswordSession`,
`lib/password-session.ts`). **Never call `supabase.auth.signInWithPassword()`:**
it goes straight to Auth, which has no limit on wrong passwords, while the API
stops after 5 for one email in 15 minutes. Settings' current-password check
uses the same function. `lib/security-config.test.ts` keeps the direct call
out. The action then calls `GET /auth/me` with the new access token to learn the account type and the
onboarding state, and redirects from that answer.

- An applicant goes to `/onboarding/applicant` until onboarding is done, then
  to `/home`. Saving onboarding's answers (`PUT /applicants/{id}/preferences`)
  is what marks it done. A finished applicant may open the onboarding page
  again, with the saved answers filled in.
- A company account goes to `/company`, which the proxy sends to
  `/coming-soon` while the business side is hidden. Companies skip the
  onboarding check, because nothing sets their onboarding flag yet.
- If the account type does not match the tab the user signed in on, the
  action signs out again and shows the wrong-password message.
- **Every failure after the session is set signs it out again**
  (`signOutHere`, `lib/sign-out-here.ts`), as the OAuth finish does. That
  includes an API that gave no answer: down, past the 10 s read limit, or a
  body that is not JSON. `GET /auth/me` is read with `readAnswer`
  (`lib/api-answer.ts`), which never throws, and the form says "We couldn't
  reach the HireLoop server". Before 2026-12-12 fetch's error escaped the
  action: the student saw Next's generic error and stayed half signed in.
- Every path picks its destination with `homePath` (`lib/auth.ts`).

## Signup

`signup/actions.ts` calls `POST /auth/signup`, not
`supabase.auth.signUp()`. The browser-side call can only write
`user_metadata`, which the user can edit, so it cannot hold the account type.
The API writes the type to `app_metadata`.

- Signup asks the minimum: first and last name, email and password (typed
  twice; the form and the action both refuse two that differ), or
  Google or LinkedIn. Location, links and work authorization are asked in
  onboarding.
- Signup redirects to `/signup/check-email`, and the user signs in after
  clicking the link, which lands on `/auth/confirm`. A stack with
  `AUTH_AUTOCONFIRM` on the API sends no email: signup answers
  `confirmation_sent: false` and the action signs the user in with the
  password they just typed (`lib/password-sign-in.ts`, shared with /login).
  When that fails, because the email already had an account with another
  password, the page asks them to sign in (`?sent=0`). This tells a visitor
  no more than trying the same password on /login does.
- **A key the API's schema does not declare is dropped silently.** A new
  field in the request body does nothing until `backend/app/schemas/` names
  it.
- An API that is down shows "We couldn't reach the HireLoop server" on the
  form, which keeps what was typed (`reach`, `lib/api-answer.ts`).

## Email links

`/auth/confirm` handles Supabase's links in two shapes: `token_hash` plus
`type` (through `verifyOtp`; the email templates are in `selfhost/supabase/`),
and `code` (through `exchangeCodeForSession`). A password reset goes to
`/login/new-password` with a session active. Anything else goes to `/login`.
A bad or used link goes to `/login?error=...`, which says so above the form.

Password reset: `/login/reset-password` sends the email and always shows
"Check your email". The link lands on `/auth/confirm`, then
`/login/new-password`, where `updateUser({ password })` sets the new one.
Only a session an email link opened in the last 30 minutes may do that: the
token's signed `amr` claim must say `recovery` (the PKCE code exchange) or
`otp` (a `token_hash` link) with a recent timestamp
(`lib/recovery-session.ts`). Without that check, anyone holding a signed-in
session (a shared computer left signed in, a copied cookie) could set a new
password there without the old one, which Settings > Sign-In & Security asks
for. A signed-in visitor without such a session is sent to Settings >
Sign-In & Security; the form's action refuses it too.
The new password is saved before `GET /auth/me` picks the page to open, so an
API that gives no answer there sends the student to `/home` and keeps the
session.

## OAuth (Google and LinkedIn)

Both are optional and need provider credentials on your own Supabase
(GoTrue) config. The buttons sit in one shared row,
`components/auth-alternatives.tsx`, on both `/login` and `/signup`.

- **A button shows only when it can work.** `lib/sign-in-providers-server.ts`
  reads the auth service's public `GET /auth/v1/settings` (2 s limit, kept 60
  s) and `lib/sign-in-providers.ts` turns it into three flags. Google is on when
  `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set or the service has
  Google on; LinkedIn and GitHub when the service has `linkedin_oidc` or
  `github` on. Unreadable settings show every button (kept 10 s), so one failed request never removes
  them from the live site; a dead button then ends on `/login?error=oauth`.
  With none, `/login` and `/signup` draw only the email form (no divider).
  The prerendered marketing pages ask `GET /api/sign-in-providers` after
  loading (`(landing)/provider-gate.tsx`) and drop a button the server says is
  off. Settings > Security lists a provider that can work or is connected.
  The failure message names only the providers shown. Only the flags reach
  the browser.
- `lib/oauth-actions.ts` calls Supabase's `signInWithOAuth()` with
  `skipBrowserRedirect: true` and redirects to the URL it returns, because a
  Server Action cannot navigate the browser.
- Google goes through HireLoop's own callback,
  `src/app/auth/google/callback/route.ts` (`lib/google-oauth.ts`), when
  `GOOGLE_CLIENT_SECRET` is set; LinkedIn, and Google without it, come back
  to Supabase's `src/app/auth/callback/route.ts`. Both exchange the code for
  a session and hand it to `finishOAuthSignIn` (`lib/oauth-finish.ts`),
  which calls `GET /auth/oauth/status`.
- Supabase creates the user itself, bypassing `POST /auth/signup`, so a
  first sign-in has no account type or profile row yet. While the business
  side is hidden, `finishOAuthSignIn` posts `POST /auth/oauth/account-type`
  with `applicant` itself, calls `supabase.auth.refreshSession()` (the token
  in hand was issued before the type was set) and sends the student to
  `/onboarding/applicant`. Any failure there signs the session out and goes
  to `/login?error=oauth&reason=...`. `/signup/choose-account-type` is kept
  for when the business side comes back.
- `/auth/finish` runs the same last step for a session whose account never
  got made (`lib/account-setup.ts`).
- An identity that already has a type goes straight to its normal
  destination.
- **The Google button sends `prompt: "select_account"`.** Without it, an
  account Google rejects looks stuck: Google silently reuses the last account
  and shows the same error. LinkedIn stays without it.
- **Own Google callback.** With `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
  set, `startGoogleFlow` (`lib/google-oauth-start.ts`) stores a state and a
  nonce in a 10-minute httpOnly cookie, and Google redirects to
  `/auth/google/callback`. That route checks the state, trades the code for
  Google's ID token and calls `signInWithIdToken()` (or `linkIdentity()` for a
  link) with the raw nonce. It then finishes as `/auth/callback` does
  (`lib/oauth-finish.ts`). Unset, the button falls back to Supabase's OAuth.
- **Every origin must be allowed.** Supabase's redirect list must include each
  origin's `/auth/callback`, and the Google OAuth client must list each
  origin's `/auth/google/callback`. Supabase silently falls back to its Site
  URL for an origin not on the list. `lib/request-origin.ts` builds the origin
  from the `Host` header.

## Cookies and the proxy

The `sb-*` cookies are httpOnly and live 7 days (`lib/supabase/cookies.ts`).
The 7 days count from the last token refresh, so they are an idle limit. A
hard cap is Supabase's session time-box. `src/proxy.ts` refreshes the session
on each request that renders session content. `lib/supabase/server.ts` is the
per-request Supabase client, for auth only, never for data.
