# Gmail notifications

Each HireLoop user can connect their own Gmail in **Settings > Notifications**.
HireLoop then emails them, from their Gmail to their Gmail, when:

- an application is **submitted** (the extension's Submitted, `POST .../finish`
  with `submitted`);
- an application **needs their input** (a batch tab reports `needs_you`, once
  on the move into that stage);
- an application **fails** (`POST .../finish` with `failed`).

The extension reports a queue tab's fill and finish to those routes
(`extension/src/queue.js`), so these emails come from the server. For a form
the queue didn't open, it sends its own Submitted notice once auto-track
records the submit (`notifySubmitted` in `extension/src/background.js`)
through `POST /applicants/{id}/gmail/notify {kind, title?, company?, detail?, link?}`.
It answers `{"sent": false}` (never an error) when Gmail is not connected,
the user turned that kind off, or the applicant has had 100 notices today
(`GMAIL_NOTICE_DAILY_CAP`). The `link` must be http or https, at most 2048
characters, with no user name or password in it, no space or control character
and a plain ASCII host (`schemas/gmail.py` `check_link`; else 422). The email
prints "Link goes to: <host>" above the link, so the user sees where it leads.

Each user picks which of the three kinds they get, and can send a test email
(`POST .../gmail/test`, up to 10 a day by `GMAIL_TEST_DAILY_CAP`; past it, 429).

## Privacy and security

- **Nothing goes anywhere but Google.** HireLoop talks to `smtp.gmail.com`
  (app password) or `oauth2.googleapis.com` and `gmail.googleapis.com`
  (OAuth). No relay, no mail service, no tracking pixel; emails are plain text.
- **Secrets are encrypted at rest.** The app password or OAuth refresh token is
  stored in `gmail_connections.secret` as a Fernet token (AES-128-CBC with
  HMAC-SHA256) under `GMAIL_ENCRYPTION_KEY`. No API answer returns it, and the
  code never logs it: a failure is logged as the exception's class, and the
  user sees a short reason (`last_error`).
- **OAuth asks only for `gmail.send`** (plus `openid email` to learn the
  address). HireLoop can send mail but can never read the user's inbox, unless
  the user turns on **Suggest Stage Changes From Gmail** or **Fill Verification
  Codes From Gmail**, which ask Google for `gmail.readonly` too
  (`email_tracker.md`, "What HireLoop reads today" and "Verification codes").
- **Disconnect** deletes the row and, for OAuth, revokes the token at Google.
  Deleting the account deletes the row (foreign key cascade).
- The key lives only in `selfhost/.env` (git-ignored). Back it up with the
  rest of that file. If it changes or is lost, stored secrets can't be read and
  each user connects Gmail again; nothing else breaks.

## Setup for self-hosters

### 1. The encryption key (required)

```sh
sh selfhost/supabase/generate-keys.sh     # adds GMAIL_ENCRYPTION_KEY if missing
docker compose -f selfhost/docker-compose.yml up -d api
```

An install made before this feature gets the key on that re-run; existing keys
are kept. Without the key, Connect answers "Gmail is not set up on this server".

Then apply the migration (`b3e9d1f04a27`, a new table):

```sh
docker compose -f selfhost/docker-compose.yml up -d migrate
```

### 2a. App password (each user, no Google Cloud setup)

1. Turn on 2-Step Verification for the Google account.
2. Make an app password at <https://myaccount.google.com/apppasswords>.
3. In HireLoop, Settings > Notifications > Gmail: enter the Gmail address and
   the 16-letter app password, then **Connect**. HireLoop checks the login with
   Gmail before saving it, and sends nothing yet.
4. Press **Send Test Email**.

Google Workspace accounts work too if the admin allows app passwords.

### 2b. Sign in with Google (optional, set up once by the self-hoster)

This adds a **Sign In With Google** button, so users don't handle app
passwords. It needs your own Google Cloud OAuth client:

1. In Google Cloud Console, make a project, enable the **Gmail API**, and set up
   the OAuth consent screen (External, Testing is fine; add each user's Gmail
   as a test user). Add the scope `.../auth/gmail.send`, and
   `.../auth/gmail.readonly` for suggested stage changes and verification codes.
2. Credentials > Create credentials > OAuth client ID > **Web application**.
   Authorized redirect URI: `<API_PUBLIC_URL>/gmail/oauth/callback`, for
   example `http://localhost:8000/gmail/oauth/callback` on one computer.
3. Put the client's values in `selfhost/.env`:

   ```sh
   GOOGLE_OAUTH_CLIENT_ID=...apps.googleusercontent.com
   GOOGLE_OAUTH_CLIENT_SECRET=...
   ```

4. `docker compose -f selfhost/docker-compose.yml up -d api`.

While the consent screen is in Testing, Google expires refresh tokens after
7 days, so users reconnect weekly; the app password method has no such limit.
After a sign-in, Google sends the browser back to
`<SITE_URL>/settings/notifications?gmail=connected` (or `?gmail=error`).

## How it works (for contributors)

- `backend/app/services/gmail.py`: encryption, SMTP and Gmail API sending, the
  OAuth flow, and `notify` / `notify_job`, which open their own session and
  never raise, so a Gmail problem never fails the application write. The
  auto-apply routes schedule them as FastAPI background tasks after the
  response.
- `backend/app/routers/gmail.py`: the routes (docstring lists them).
- The OAuth callback has no sign-in, so it does nothing itself: it sends the
  browser to the web app's `/settings/notifications/gmail-finish`, which
  finishes with `POST /applicants/{id}/gmail/oauth/complete` using the
  signed-in user's own token. A `state` JWT (HS256, 5 minutes, key derived
  from `GMAIL_ENCRYPTION_KEY`) names the user who pressed Connect, and the API
  refuses a state that names anyone else. That binds the flow to the browser's
  session: a victim tricked into opening an attacker's consent link ends on
  Settings with an error, and nothing is linked (login CSRF). A nonce cookie
  was not used because the API and web app may sit on different hosts, so
  the web app cannot set a cookie the API's callback would receive.
- `frontend/src/app/(seeker)/settings/notifications/gmail-card.tsx` and
  `frontend/src/lib/gmail-actions.ts`: the Settings card.
- Tests: `backend/tests/test_gmail.py` (no network: SMTP and HTTP are faked).

## Testing with Mailpit

`backend/tests/test_gmail_mailpit.py` sends the Auto Apply emails for real:
it connects an app password, then calls the routes the extension calls
(`PUT .../fill` with `needs_you`, `POST .../finish` with `failed` and
`submitted`, and `POST .../gmail/notify`), and reads each email back from
Mailpit's API. `.github/workflows/gmail-mailpit.yml` runs it with Mailpit and
Postgres as services. Locally:

    docker run -d -p 1025:1025 -p 8025:8025 -e MP_SMTP_AUTH_ACCEPT_ANY=1 -e MP_SMTP_AUTH_ALLOW_INSECURE=1 axllent/mailpit
    MAILPIT_SMTP=localhost:1025 MAILPIT_API=http://localhost:8025 uv run pytest tests/test_gmail_mailpit.py

The test sets `GMAIL_SMTP_TEST_SERVER` (config.py), which sends app-password
mail over plain SMTP to that server instead of smtp.gmail.com. It takes only
a loopback host (`localhost`, `127.0.0.1`, `::1`) and refuses anything else,
so an app password never leaves the machine unencrypted. Leave it unset
outside tests.
