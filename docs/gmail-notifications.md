# Gmail notifications

**Who sends them.** With `NOTICE_FROM_EMAIL` and `SMTP_HOST` set, HireLoop sends
notification emails itself, from that address to the user's sign-in email, and
never asks to send from anyone's Gmail. The live site does this from
`support@` its own domain (Raymond's call, 2026-12-28;
`infra/*/host/docker-compose.*.yml`). The three switches then live on the
profile (`notify_submitted`, `notify_needs_input`, `notify_errors`), start off,
and send at most 20 emails a day to one person (`SERVER_NOTICE_DAILY_CAP`),
because sign-up mail shares the same mail service. Without `NOTICE_FROM_EMAIL`,
the rest of this page applies.

Each HireLoop user can connect their own Gmail in **Settings > Integrations**.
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

The extension's Settings show no email switches, and no switch for **Fill
Verification Codes From Gmail**: the envelope sends the person to HireLoop. Google's
sign-in always finishes on the website, never in the extension
(`/settings/notifications?turn_on=codes` stays for older installed extensions;
`extension/README.md`, "Verification codes from Gmail").

Each user picks which of the three kinds they get in Settings > Notifications, and can send a test email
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
- **OAuth asks only for what is used** (plus `openid email` to learn the
  address). Connect asks for `gmail.send`: HireLoop can send mail but can never
  read the user's inbox, unless
  the user turns on **Suggest Stage Changes From Gmail** or **Fill Verification
  Codes From Gmail**, which ask Google for `gmail.readonly`. A Gmail
  connected only for those cannot send (`can_send`). `can_read` says whether
  the stored sign-in may read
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
3. In HireLoop, Settings > Integrations > Gmail: enter the Gmail address and
   the 16-letter app password, then **Connect With App Password** (behind **Use an App Password** when the
   server offers Google). HireLoop checks the login with
   Gmail before saving it, and sends nothing yet.
4. Press **Send Test Email**.

Google Workspace accounts work too if the admin allows app passwords.

### 2b. Sign in with Google (optional, set up once by the self-hoster)

This lets users connect with Google, so they don't handle app passwords, and
is the only way to turn on the two switches that read Gmail. It needs your own
Google Cloud OAuth client. An AI coding tool can walk you through it with the
prompt under "Setup prompt for an AI tool". By hand:

1. In Google Cloud Console, make a project, enable the **Gmail API**, and set up
   the OAuth consent screen. Choose **Personal** if Google offers it and only
   one person uses this server: it has no 7-day limit and no warning screen,
   but it can't be chosen later, and it works only for the Google account that
   created the project, so use the one whose Gmail you will connect. Otherwise choose External (Testing is fine;
   add each user's Gmail as a test user). Add the scope `.../auth/gmail.send`, and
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

While an External app is in Testing, Google expires refresh tokens after
7 days, so users reconnect weekly; the app password method has no such limit.
Google states that limit for Testing only. **Publish App** moves the app to In
production. Without Google's verification, users then see an "unverified app"
warning, and at most 100 people can ever sign in. Google also ends a sign-in
after six months without use, or when the user changes their Google password.
(Google's pages, read 2026-12-28:
<https://developers.google.com/identity/protocols/oauth2>,
<https://support.google.com/cloud/answer/15549945>.)

After a sign-in, Google sends the browser back to
`<SITE_URL>/settings/integrations?gmail=connected` (or `?gmail=error`).

### Setup prompt for an AI tool

Settings > Integrations shows **Copy Setup Prompt** on a self-hosted server
with no Google client. It copies this text, for an AI coding tool opened in the
HireLoop folder (`gmail-setup.ts`; a test keeps the two the same):

```text
Help me set up Google sign-in for Gmail on my own HireLoop server. You are in the HireLoop folder on my computer.

Rules:
- Never ask me for the client secret in this chat, and never print selfhost/.env or any secret in it.
- Take one browser step at a time and wait for me. I do every sign-in and accept every Google term myself.
- Read "Setup for self-hosters" in docs/gmail-notifications.md first. If it differs from this prompt, follow the document.

Steps:
1. Read only API_PUBLIC_URL from selfhost/.env. My redirect address is that value followed by /gmail/oauth/callback. Show it to me.
2. Check whether GMAIL_ENCRYPTION_KEY has a value, without showing it. If it is empty, run: sh selfhost/supabase/generate-keys.sh (in Git Bash on Windows). Never replace a key that is there.
3. Walk me through Google Cloud Console:
   - Create a project and turn on the Gmail API.
   - Set up the consent screen. If I am the only person who will use this server and Google offers the Personal type, choose it now, because it can't be changed later. It works only for the Google account that created the project, so that must be the Gmail account I will connect. Otherwise choose External and add each person's Gmail address as a test user.
   - Add the scopes gmail.send and gmail.readonly.
   - Create an OAuth client of type Web application with my redirect address.
4. Tell me to put GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in selfhost/.env myself. Then check only that both have a value.
5. Ask me first, then run: docker compose -f selfhost/docker-compose.yml up -d
6. Tell me to open Settings > Integrations in HireLoop, press Connect next to Gmail and sign in with Google, then press Allow Verification Codes. If Google says redirect_uri_mismatch, compare the two addresses character by character.
7. If I chose External, tell me that Google ends the sign-in every 7 days while the app is in Testing. Offer to show me Publish App and explain its warning screen and its limit of 100 people first.
```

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
- Google Calendar shares this client, callback and finish step
  (`google-calendar.md`), and Disconnect revokes at Google only when it does
  not use the same account.
- The finish route puts only a short code in `?gmail_error=`, never text, so a
  crafted link can't put its own sentence on Settings.
  `frontend/src/lib/gmail-connect-errors.ts` turns the API's sentence into the
  code and back; its test fails when `gmail.py` rewords one of them.
- `frontend/src/app/(seeker)/settings/integrations/gmail-card.tsx` and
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
