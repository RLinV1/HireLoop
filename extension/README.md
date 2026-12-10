# Job Application Helper (Chrome extension)

A Manifest V3 Chrome extension that fills job application forms from the data
you saved on **your own self-hosted WorkIt server**: your profile, contact
details and links, your Application answers (work authorization, sponsorship,
EEO self-identification...), your experience bank and your default resume.

You stay in charge of every application:

- It fills only empty fields, and only with facts you saved. A field your data
  doesn't answer is left blank and listed under **Needs you**; it never guesses.
- Written questions ("Why do you want to work here?") get a **drafted answer**
  from your saved experience, which you edit and insert yourself.
- It **never presses Submit** (or Next, Create Account or Sign In), never
  touches captchas, emailed codes or consent checkboxes, and never fills
  someone else's details (references, emergency contacts, referrers) with
  yours.
- When a job site makes you **create an account** first (Workday, iCIMS,
  Taleo, SuccessFactors), it fills your email and a strong password your
  server makes and saves first. On that site's **sign-in** page it fills
  the saved one. See "Job site accounts and the Password Manager" below.

This is original work written for this repository. It talks to the WorkIt
backend's API (the MIT-licensed `backend/` here, originally from the WorkIt
project); it shares no code with any other autofill extension.

## Install (load unpacked)

1. Open `chrome://extensions` in Chrome (or any Chromium browser, version 116+).
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this `extension/` folder.
4. Pin "Job Application Helper" to the toolbar.

No build step: the extension is plain JavaScript.

## Configure

1. Run your WorkIt server (see `selfhost/` at the repo root). The extension
   needs the **API** address, e.g. `http://localhost:8000`, not the web app's
   (`http://localhost:3000`).
2. Click the toolbar icon, enter the API address, and press **Connect**.
   Chrome asks to let the extension reach that one address: allow it. Plain
   `http://` is accepted only for this computer and private networks; anywhere
   else use `https://`.
3. Sign in with your WorkIt email and password. (Signed up with Google? Set a
   password on the web app first.)

The server side lives in `backend/app/routers/autofill.py`:

| Route | Use |
| --- | --- |
| `GET /autofill/config` | public check that the address is a WorkIt API |
| `POST /autofill/session`, `POST /autofill/session/refresh` | email + password sign-in and token refresh, through the API to Supabase Auth |
| `POST /autofill/session/logout` | Sign out: ends the session at Supabase Auth, so the stored refresh token stops working |
| `GET /autofill/me` | your profile, Application answers, experience bank and the resume to attach |
| `POST /autofill/draft` | a drafted answer to one written question (counts one AI use a day, `AI_AUTOFILL_CAP`) |
| `POST /autofill/claude/requests`, `GET`/`DELETE .../{id}` | Ask Claude: hand the form's written questions to your own Claude through the MCP server, poll for its answers, stop waiting |
| `GET`/`POST`/`DELETE /autofill/claude/token` | Connect Claude: the personal token for Claude Desktop or Claude Code |

It also uses `GET /applicants/{id}/resumes/{id}/bytes` (resume file) and
`POST /jobs/added-by-link` with `track_only` (Track this application).

Server settings (`selfhost/.env` with Docker Compose, else the backend's
`.env`): `AI_AUTOFILL_CAP` and `AI_AUTOFILL_SHARE` (daily drafted answers).
Compose passes the stack's `ANON_KEY` as `SUPABASE_ANON_KEY`, the key the API
sends to Supabase Auth on sign-in; without it the service key is used,
server-side only.

## Use

1. Open a job application form (Greenhouse, Lever, Ashby, Workday,
   SmartRecruiters or a company's own form).
2. Click the toolbar icon and **Fill this page**, or press **Alt+Shift+F**
   (change it at `chrome://extensions/shortcuts`).
3. A panel opens on the right:
   - **Needs you**: required fields your data doesn't answer, and why.
   - **Written questions**: press **Draft answer**, edit the draft, then
     **Insert into form**. Placeholders such as `[name]` mean the AI never saw
     that detail: replace them. Or press **Ask Claude** to have your own
     Claude write them (and a cover letter, if ticked): say "Answer my
     HireLoop questions" in Claude, and each answer appears in its box to
     edit and insert. Set it up once under **Connect Claude** in the popup
     (`docs/claude-mcp.md`).
   - **Filled**: everything it filled, outlined green on the page. Click a row
     to scroll to the field. Check each one.
   - **Track this application**: adds the job to your applications tracker.
4. On multi-step forms (Workday), press **Fill again** (or the shortcut) after
   you move to each next step.
5. Review the whole form and submit it yourself.

Outline colors: green filled, amber typed but check the suggestion, red needs
you, blue written question.

## Job site accounts and the Password Manager

Some job sites ask you to create an account before you apply. When you
press **Fill this page** on such a page:

- **Create Account form** (two password boxes, a "Verify password" box,
  `autocomplete="new-password"`, or a Create Account / Register button):
  the extension asks your server for this site's account. The server makes
  a 20-character password (shorter only if the password box has a
  `maxlength`), encrypts it with `SITE_ACCOUNTS_KEY` and saves it with your
  profile email, then the extension types both into the form. If the site
  already has a saved account, it fills that one instead: it never makes a
  second password for one site.
- **Sign In form** (one password box): it fills the saved email and
  password for this site, if there is one.
- **Change password form** (current + new): left alone.

You press Create Account or Sign In yourself, tick the terms box yourself,
and do any CAPTCHA or emailed code yourself. Your saved accounts are in the
web app's **Password Manager** (Application Info → Password Manager):
show, copy, change (after you change it on the site) or remove each one, or
**Add Account** to save one you made yourself (leave the password blank and
the server makes a strong one). The extension fills those on the site's
Sign In form too.

Safety rules:

- The site an account belongs to is the page's own host name, taken from
  Chrome (the address of the frame the script runs in), never from the
  page. So a page can only ever receive its own site's password.
- Passwords are filled on `https` pages only (`http` only on this computer,
  for tests).
- A password never appears in the panel's text, the extension's storage
  or its logs. The server sends it with `Cache-Control: no-store`.

Routes (`backend/app/routers/site_accounts.py`):

| Route | Use |
| --- | --- |
| `POST /site-accounts/for-page` | the account for a Create Account form (made and saved first, or the site's existing one) |
| `POST /site-accounts/sign-in` | the site's saved accounts, for its Sign In form |
| `GET /site-accounts`, `POST /site-accounts`, `GET /site-accounts/{id}/password`, `PATCH`, `DELETE` | the Password Manager's list, Add, Show, Change and Remove |

## Privacy

- The extension talks to **one host**: the server you configured. No
  analytics, no telemetry, no third-party requests, no remotely loaded code.
- It has no access to any site until you press the button or the shortcut on
  that tab (`activeTab`); there is no always-on content script.
- Your access token is kept in `chrome.storage.session` (memory, cleared when
  the browser closes); your refresh token in the extension's own IndexedDB so
  you stay signed in. Neither is readable by the scripts it injects into web
  pages (`chrome.storage.local`, which they can read, holds only the server's
  address and your email). **Sign out** ends the session on your server too, so
  the refresh token stops working, then removes both; **Forget server** also
  removes the host permission.
- A saved job-site password goes only to the page of the site it belongs
  to, and only when you press Fill there.
- Your data is fetched when you fill a page and cached in session storage for
  two minutes. Nothing from the page is sent anywhere except, when you press
  **Draft answer**, the question and the page's text to your own server, which
  passes them to the AI model your server is configured with (identity details
  are removed first by the server's model layer). **Track this application**
  sends the page's address, company and title to your server.

## Limits

- Forms inside another site's embedded frame (a company page embedding a
  Greenhouse board) can't be reached with `activeTab`; the panel links the
  embedded form so you can open it in its own tab.
- Custom dropdowns are best effort: when a list doesn't open or no option
  clearly matches your saved answer, the field is left for you.
- Work history with several entries (Workday's "My Experience") is not filled
  entry by entry; only current company, title and school-level facts are.
  Dates split into separate month, day and year boxes are left for you.
- Fields inside closed shadow roots can't be reached. A form in a frame from
  another site isn't filled (see above); a frame from the same site is, and
  gets its own panel.
- Accounts without a password (Google-only sign-in) must set one first.

## Develop and test

```sh
cd extension
npm install          # jsdom (unit tests) and playwright-core (browser check)
npm test             # node --test: matcher, options, profile, filler, account forms, panel on HTML fixtures
npm run lint         # syntax check of every script
CHROME_PATH=/path/to/chromium npm run test:browser
CHROME_PATH=/path/to/chromium npm run test:e2e   # against a running stack, below
```

`test:browser` loads the unpacked extension in Chromium (branded Chrome no
longer loads unpacked extensions from the command line; use Chromium or Chrome
for Testing), points it at a stand-in API, signs in through the popup and fills
the fixture pages in `test/fixtures/` (hand-written forms in the style of each
job system). Its copy of the manifest grants the two local hosts up front,
since a test can't answer Chrome's permission prompt or click the toolbar.

`test:e2e` (`test/browser/real.mjs`) runs against a real stack started with
`docker compose -f selfhost/docker-compose.yml up -d --wait`: it makes an
applicant through the API (profile, Application answers, experience bank,
resume PDF), signs in through the popup and fills every fixture, including
`react-app.html` (React 18 and react-select, bundled on the fly with
esbuild), `workday-multistep.html`, `hard-generic.html` and
`iframe-host.html`. It checks each field, React's state, the resume's bytes,
that nothing is submitted and that unknowns are flagged, then tracking in
the web app, token refresh, sign-out, the sign-in brake and a stopped API.
Optional settings:

- `STUB_LLM_HOST=172.18.0.1` (the compose network's gateway: `docker network
  inspect workit_default`) with `SCOUT_BASE_URL=http://172.18.0.1:18901/v1`,
  `SCOUT_MODEL=stub-model` and a small `AI_AUTOFILL_CAP` (8) in
  `selfhost/.env`: drafted answers through a stand-in model that records the
  prompts (`test/browser/stub-llm.mjs`), to check no identity reaches it.
- `JWT_EXPIRY=90` (also in `selfhost/.env`): waits for a token to expire and
  checks the extension refreshes it.
- `HIRELOOP_COMPOSE=selfhost/docker-compose.yml` (absolute path): stops and
  restarts the API to check the "can't reach your server" path.

Layout:

```
manifest.json
src/background.js        service worker: sign-in, tokens, API calls, injection
src/shared/server.js     server address checks (popup + worker)
src/popup/               connect, sign in, fill
src/content/             injected on demand:
  text.js profile.js matcher.js options.js job.js scan.js fill.js panel.js main.js
test/                    node --test unit tests, fixtures, browser check
```

## License

MIT, see `LICENSE` (copyright line to be completed by the repository owner).
