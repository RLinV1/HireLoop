# Auth: design

How sign-up, sign-in and token checks work, and why. The rules every change
must keep are in `../backend/CLAUDE.md` (Auth) and `../frontend/CLAUDE.md`
("Auth and the API"). The code is the source of truth:
`backend/app/routers/auth.py`, `backend/app/security.py`,
`backend/app/deps.py`.

## Self-hosted GoTrue

HireLoop uses Supabase Auth, which is **GoTrue**, and runs it as the `auth`
service in the compose stack (`selfhost/docker-compose.yml`). GoTrue stores
the password hash in `auth.users`, issues the access and refresh tokens, and
sends confirmation and reset emails. The API never hashes a password and
never signs a token.

- GoTrue **signs access tokens with ES256**. The keys are made by
  `selfhost/supabase/generate-keys.sh` and kept in `selfhost/.env`
  (`JWT_KEYS`, `JWT_JWKS`). Keep that file private and backed up: without it
  no session can be verified.
- Email goes through SMTP (`SMTP_*`). By default that is Mailpit, which
  catches every message at `http://localhost:8025`. The Compose stack defaults
  to `AUTH_AUTOCONFIRM=true`, so new accounts can sign in immediately. Set it
  to `false` to require a confirmation link.
- Google, LinkedIn and GitHub sign-in are optional (`GOOGLE_`, `LINKEDIN_` or
  `GITHUB_` before `AUTH_ENABLED`, `CLIENT_ID` and `CLIENT_SECRET`). Their redirect is
  `<SUPABASE_PUBLIC_URL>/auth/v1/callback`, and each web origin's
  `/auth/callback` must be allowed in GoTrue's redirect list.
- Browsers reach GoTrue and Storage through `SUPABASE_PUBLIC_URL`. The API
  rewrites signed Storage links to that address
  (`backend/app/services/public_urls.py`), and the web app rewrites the
  start of an OAuth sign-in (`frontend/src/lib/supabase/public-url.ts`).

## The public edge

The web app and the API reach GoTrue inside Docker, at
`http://supabase:8000` (the web app's `NEXT_PUBLIC_SUPABASE_URL` and the
API's `SUPABASE_URL`, both set to that in `selfhost/docker-compose.yml` and
the deploy workflows' image builds). Sign-in, signup, password reset, token
refresh, sign-out, `verifyOtp` and the JWKS read all go that way. No browser
code talks to GoTrue (there is no `createBrowserClient()`), and the extension
signs in through the API.

So the public Supabase hostname opens only the Auth paths a browser loads
itself. Everything else under `/auth/v1` answers 404 at the edge. Open, a
script could call GoTrue's `/signup`, `/token?grant_type=password`, `/otp`,
`/magiclink` or `/recover` straight from the internet and skip the web app's
Turnstile check and the API's signup rules (2026-12-13 audit).

| Path | Methods | Why a browser opens it |
| --- | --- | --- |
| `/auth/v1/verify` | GET | The link in GoTrue's own emails: an email change (`changeEmail` in `frontend/src/lib/account-actions.ts`) uses GoTrue's default template, which links here. Signup and reset emails link to the web app's `/auth/confirm` instead (`selfhost/supabase/gateway/email-templates/`). |
| `/auth/v1/authorize` | GET | The start of a Supabase OAuth sign-in (`signInWithOAuth` in `frontend/src/lib/oauth-actions.ts`: LinkedIn, GitHub, and Google when the web app has no Google client of its own). The server action sends the browser there through `supabaseUrlForBrowser`. |
| `/auth/v1/callback` | GET, POST | Where Google, LinkedIn or GitHub send the browser back (`GOTRUE_EXTERNAL_GOOGLE_REDIRECT_URI`), for sign-in and for linking (`linkIdentity` asks GoTrue server-side and gets the provider's own address). |
| `/auth/v1/health` | GET | The deploy workflows check it from the internet after each deploy. |
| `/storage/v1/*` | any | Signed Storage links (photos, resume files). Storage checks each request's token or signature itself. |

Left out on purpose: `/token` (no browser refreshes a session, so the
password grant and the refresh grant both stay inside), `/user`, `/logout`,
`/settings` and `/.well-known/jwks.json` (the API reads the JWKS inside
Docker). `/verify` is GET only: a POST there takes an emailed six-digit code
with the address, which only the web app's server should send.

The edges that enforce it: `infra/aws/host/Caddyfile` and
`infra/gcp/host/Caddyfile`. They compare the path exactly as sent
(case-sensitive, not cleaned), so `..`, a doubled slash or another case
cannot reach a path off the list. A self-hosted server copies the same list
into its own proxy (`selfhost/README.md`, "Running it on your own server").
The stack's own gateway (`selfhost/supabase/gateway/Caddyfile`) stays open on
all of `/auth/v1`, because the web app and the API use it inside Docker; its
host port binds to 127.0.0.1 only.

A new browser-facing Auth flow (a magic link, another OAuth provider's POST
callback, a browser Supabase client) adds its path to both Caddyfiles, this
table and the self-host example in the same change.

## The flow

```
signup   Next action --POST /auth/signup--> FastAPI --admin API--> GoTrue
                                              creates auth.users with
                                              app_metadata.account_type,
                                              then the profile row, same id
         redirect to /signup/check-email (the user opens the email's link)
         /auth/confirm --verifyOtp(signup)--> GoTrue, then redirect to /login

login    Next action --POST /autofill/session--> FastAPI --password--> GoTrue
                                              (FastAPI counts wrong passwords)
         Next action stores the session it answers (sets sb-* cookies)
         Next action --GET /auth/me, Bearer--> FastAPI  (account type, onboarding)

reset    /login/reset-password --resetPasswordForEmail--> GoTrue (email)
         /auth/confirm --verifyOtp(recovery)--> session set
         /login/new-password --POST /auth/password-check--> FastAPI
         then --updateUser({password})--> GoTrue

request  Browser --sb-* cookie--> Next (src/proxy.ts refreshes the session)
         Server code --Authorization: Bearer <access token>--> FastAPI
```

## Signup goes through the API

- **Not `supabase.auth.signUp()`.** The account type must land in
  `app_metadata`, which only the service-role key can write. `signUp()` can
  set only `user_metadata`, which the user can edit.
- **The auth user comes first, the rows second.** The profile id is the
  `auth.users` id and a foreign key to it. Everything from the first
  `db.add()` to the commit sits in one `try`, whose `except` deletes the auth
  user. A flush outside it could fail on a constraint and leave an auth user
  with no profile. That email would then answer 409 on every retry and sign
  in to nothing.
- **Easy passwords are refused** (Raymond's call, 2026-12-27). `is_strong`
  (`backend/app/services/password_strength.py`) takes the person's name, email and
  "hireloop" out of the password and scores the rest with `zxcvbn`, which knows common
  passwords, names, dates and keyboard runs; under 3 of 4 is refused. It runs inside the
  API and sends nothing anywhere. Sign-up checks it itself; the reset page and Settings
  ask `POST /auth/password-check` before they call GoTrue, whose own rule is only the
  length. Passwords set before this keep working.
- **A taken email returns the same 201** with a dummy id and no profile row,
  so a caller cannot tell whether an address is registered. The frontend
  always goes to check-email.
- **Verification email.** The API creates the user without `email_confirm`,
  then asks GoTrue to send the confirmation (`auth.resend`), since the admin
  `create_user` sends none. With `AUTH_AUTOCONFIRM=true` it passes
  `email_confirm: true` and sends nothing. The answer is still the same 201.
- **Company signup is closed.** `signup()` and `complete_oauth_account_type()`
  return 403 for the company type. The business side is not built. Every
  working account is an applicant.
- **Bot check is optional.** If `TURNSTILE_SECRET_KEY` is set, password signup,
  sign-in and the waitlist verify a Cloudflare Turnstile token server-side. Each
  form names itself as the widget's `action`, and the token must carry that
  action and the hostname of `SITE_URL`, so a token from another form or site is
  refused. Cloudflare's test keys carry neither, so they fail here. If it is empty,
  verification is skipped and the widget renders nothing. The widget takes the
  page's light or dark look, not the computer's, and the form's width; on the
  waitlist it shows only when there is something to press. An empty secret must
  never block signup (it once did).
- **Invite-only sign-up.** `SIGNUP_ALLOWED_EMAILS` lists the emails that may
  make an account (`@example.com` for a domain; empty means everyone).
  `signup()` and `complete_oauth_account_type()` both check it and answer 403
  before anything is made, so a Google sign-in cannot go around it. A refused
  provider sign-in also deletes the `auth.users` row GoTrue had made, or a
  later invite could not sign up by email: the address would count as taken.
  A row with a profile is never deleted, even when an old token names no
  account type. Someone
  can tell that an email is not invited, never that it is registered. An
  account that exists keeps working after its email leaves the list.
- **The waitlist.** While `SIGNUP_ALLOWED_EMAILS` is set, the marketing pages
  show Join the Waitlist in place of the sign-up buttons
  (`GET /waitlist` says which; an unreadable answer shows sign-up). A request
  is an email and a reason (`POST /waitlist`, five a day for one address or
  IPv6 /64, 20 for one network: IPv4 /24, IPv6 /48; the same answer for an
  email already on the list). It waits as Unconfirmed until the person opens
  the emailed link and presses Confirm My Email (`/waitlist?token=`, one use,
  7 days), so no one joins as someone else and a mail scanner that opens links
  confirms nothing. The API keeps the token's hash only. At most 50 of these
  emails go out a day, three to one address, to protect the mail server's own
  limit. With the bundled Mailpit they reach no real inbox, so set real SMTP
  before you share an invite-only site. Past 50 a request is kept with no email, and an admin can still
  approve it. Past 5,000 unconfirmed requests the oldest go, so a flood never
  closes the form. With no `SMTP_HOST`,
  requests go straight to Waiting. An admin approves it on `/admin?tab=waitlist`: that commits first, so the person can
  sign up at once, then sends one email through `SMTP_*`
  (`services/waitlist_email.py`). A failed email shows as Email Not Sent with
  Send Again. The approval outlives the sign-up, because signing up again is how
  someone gets a second confirmation email; the Admin page hides people who
  have an account. Deleting the account or changing its email deletes the row,
  so one approval never makes a second account.
- **The live hosts always confirm by email.** Their Compose files fix
  `AUTH_AUTOCONFIRM` to `"false"`: `generate-keys.sh` copies `true` from
  `.env.example`, which would have let anyone use an address that isn't theirs.
- **Password length** is 8 or more, in `SignupRequest.password` and the form's
  `PASSWORD_MIN_LENGTH`. Keep both in step with GoTrue's own minimum.

## How a token is verified

`get_current_account` (`app/deps.py`) reads `Authorization: Bearer`, never a
cookie: the `sb-*` cookies belong to the Next origin and are chunked and
encoded. Then:

1. It checks the signature against GoTrue's public JWKS
   (`{SUPABASE_URL}/auth/v1/.well-known/jwks.json`), cached by `PyJWKClient`,
   so there is no network call per request. Only ES256 and RS256 are
   accepted. The old shared-secret HS256 scheme is deliberately unsupported:
   that secret can mint tokens, so holding it here would let a leak forge any
   user. There is no `JWT_SECRET` setting in the API for this reason.
2. It checks `aud == "authenticated"`, the issuer and the expiry, with 60
   seconds of leeway for `iat` and `exp`. A container whose clock ran a little
   behind once refused every brand-new token. A refused token logs its cause,
   never the token.
3. It reads `sub` (the `auth.users` id, which is the profile's primary key)
   and `app_metadata.account_type`, then loads the profile row. Onboarding
   state comes from that row, never from the token.

## OAuth (Google)

`signInWithOAuth()` makes the `auth.users` row inside GoTrue, never through
the API. So `app_metadata.account_type` and the profile row are missing
afterward. `GET /auth/oauth/status` and `POST /auth/oauth/account-type` close
that gap. Both use `get_verified_identity`, which checks the token without
needing a profile. `account-type` sets the claim through the same admin API as
signup, then creates the profile. On failure it resets `account_type` to
`None` and keeps the auth user, because that Google session is real.

With only applicants, `/auth/callback` posts `applicant` itself, refreshes the
session so the token carries the claim, and sends a new account to onboarding.

**A failure after GoTrue made the session signs that session out**
(`frontend/src/lib/oauth-finish.ts`). Otherwise the user keeps a session with
no account, passes the page checks, and every API call answers 401. The seeker
pages and onboarding send a session with no account type to `/auth/finish`
(`frontend/src/lib/account-setup.ts`), which runs the last step again. A call
with no answer (API down, or past the 10-second read limit in
`lib/api-timeout.ts`) must be caught, or the callback answers 500 with the
session already made.

GoTrue's "allow new users to sign up" must stay on. It applies to OAuth
sign-ups too, so turning it off blocks first-time Google sign-in before it
reaches the API. A type-less account can do nothing (`get_current_account`
answers 401).

## Identity

- **One email, one account.** Sign-up for a taken address never says so.
- **The profile id is the `auth.users` id**, with `ON DELETE CASCADE` and no
  default. Deleting an auth user deletes its profile.
- **`email` on the profile is a copy** for display and queries. GoTrue's is
  the real one. Change Email changes GoTrue's, and the API copies it to the
  row on the account's next request.
- **Automatic identity linking is on.** A password account and a Google
  sign-in for the same verified email link. With email confirmation on, no one
  can register an address first and wait for its owner.

## Settings actions

All are in `frontend/src/lib/account-actions.ts`.

- **Change Password** checks the current password first by signing in with it.
  A session left open on a shared computer then cannot lock the owner out.
  The server decides whether to ask from the account's identities, never from
  what the form sends.
- **Set Password** is the same action for an account with only Google. There
  is nothing to check, so an open Google-only session can set a password.
  GoTrue exposes no flag and adds no `email` identity for it, so every place
  that sets a password also saves `password_set` in the user's metadata
  (`PASSWORD_SET` in `frontend/src/lib/has-password.ts`), and `hasPassword`
  reads both. Without it Settings said "Not set" for ever and never asked for
  the current password.
- **Change Email** calls `updateUser({ email })`. GoTrue sends a confirm link,
  and a second to the old address when "secure email change" is on.
- **Connect and Disconnect Google** use `linkIdentity()` and
  `unlinkIdentity()`. Linking needs manual linking on in GoTrue
  (`GOTRUE_SECURITY_MANUAL_LINKING_ENABLED`, on in the Compose stack). Disconnect
  is refused for the last identity.
- **The callback's `?next=`** is followed only for a path under `/settings/`.
- **Delete Account** is `DELETE /auth/me`: Storage files first, then the auth
  user through the admin API, whose cascade removes every row. Both steps can
  repeat, so a retry finishes a failed delete. The route uses
  `get_verified_identity`, so a retry after a successful delete gets 204, not
  401. The Next action then clears cookies with a local sign-out.
- **The `sb-*` cookies** are `Secure` only when `NODE_ENV` is production, so
  plain HTTP works on localhost. Put the web app behind HTTPS if you expose it.

## Claude's sign-in (the connector)

A user can connect their own Claude app to HireLoop. Here HireLoop is the
OAuth **server**. The API serves the OAuth endpoints and the MCP server at
`<api>/mcp` (`backend/app/connector/`, `backend/CLAUDE.md`, "The connector").
The user approves on the web app's `/connect/claude` with their normal
session. Signed out, the page sends them to `/login?next=...`. `next` is
honoured for that page only.

Disconnect, on the Claude row in Settings > Integrations, calls
`DELETE /applicants/{id}/connector`. It deletes
every access and refresh token given for the user, and any sign-in allowed but
not traded, so the next `/mcp` call is a 401. Removing the connector in Claude
alone leaves the tokens alive until they expire.

HireLoop does not use GoTrue's own OAuth 2.1 server for this. Its tokens would
be ordinary session JWTs that every route accepts, where a connector token
should reach the connector only. Tests also cannot run it, since the test
database has no GoTrue.

## The extension's sign-in

The Chrome extension (`extension/`) signs in through the API:
`POST /autofill/session` proxies a password sign-in to GoTrue, with 5 failures
per email per 15 minutes (kept in one process's memory, so a restart resets
it). `POST /autofill/session/refresh` renews it, and
`POST /autofill/session/logout` revokes the refresh token at GoTrue. The
extension keeps the refresh token in its own IndexedDB, never
`chrome.storage.local`, which content scripts can read. See
`extension/README.md`. The popup also offers **Sign In on the Website**, next,
and **Continue with Google**, the same way in, where `GET /autofill/config`
names `google` in `sign_in` (`GOOGLE_AUTH_ENABLED`).

## Signing the apps and the extension in through the website

A password form can't take Google, LinkedIn or GitHub, so the extension and
the apps can also sign in with whatever account the browser has:

1. It makes a random verifier, keeps it, and opens
   `/app-sign-in?challenge=<S256 of it>&app=extension` (or `app=app`).
2. Signed out, the person signs in there in any way the site offers. The
   invite list and email check apply as they always do.
3. The page names the account and waits for **Connect**. It then asks
   `POST /apply-app/sign-in` for a one-time code bound to the challenge.
4. The page gives the code to the extension through its bridge, or to an app
   through `hireloop://signed-in?code=...`.
5. The holder of the verifier trades both at `POST /apply-app/session` for a
   new session of its own.

A code works once, for 5 minutes, and is useless without the verifier, so
another program that catches the link gets nothing. The page never shows a
link to copy, so nobody can be talked into sending one. The extension takes a
code only from the website address its own server names, and only while a
sign-in it started is open. `services/app_sign_in.py` has the server side.

A phone app signed in this way also signs its website tabs in: when a tab lands
on `/login`, it asks `POST /apply-app/web-view-code` for a one-minute code and
opens `/app-session#code=...&next=...`, which trades it for a website session.
The API refuses that for a session made with a password.

The desktop app is a window on the website and holds no session. It starts the
same sign-in when someone presses Google, LinkedIn or GitHub in it, then opens
`/app-session#code=...&verifier=...` in its window, and the website's server
makes the trade. The website takes a verifier only from Electron, so a link in
an email can't sign a browser in to someone else's account.
