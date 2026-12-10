# 2026-12-10: account creation on job sites

## What changed
- **Backend: job-site accounts.** New table `site_accounts` (migration
  `e5d8a2c47f19`, RLS on, no policies): one row per student, site (the
  page's host) and email, the password sealed with AES-256-GCM under the
  new `SITE_ACCOUNTS_KEY` (`app/services/site_secrets.py`; associated data
  binds it to the row and its owner). Routes in
  `app/routers/site_accounts.py`: `POST /site-accounts/for-page` (the
  account for a Create Account form: the server makes a 20-character
  password, or the box's maxlength down to 12, and saves it before it is
  returned; a site that already has one gets that one back),
  `POST /site-accounts/sign-in`, and the web app's list, Show, Change and
  Remove. `no-store` on every answer that holds a password. Design notes:
  `backend/app/models/CLAUDE.md`, "Job-site sign-ins".
- **Self-hosting:** `generate-keys.sh` writes `SITE_ACCOUNTS_KEY` once and
  never replaces it (not even `--rotate-jwt`); compose passes it to the
  API; `selfhost/README.md`'s Backups says to keep it with the database.
- **Extension:** `src/content/account.js` finds a Create Account form (two
  password boxes, a confirm box, `new-password`, Workday's
  `createAccountPassword`/`verifyPassword` ids, or a Create Account /
  Register button), a Sign In form (one password box) or a change-password
  form (left alone). `main.js` fills it before the general fill; the
  service worker names the site from Chrome's `sender.url`, never from the
  page, and fills passwords on https pages only (http on localhost for
  tests). It never presses Create Account or Sign In, never ticks the terms
  box, never touches a CAPTCHA or emailed code. The panel's new "Create
  account" / "Sign in" box says what it did and what the user does next.
  A saved password longer than a box's maxlength is flagged, never cut.
- **Web app: Password Manager**, its own part of Application Info
  (`/auto-apply/info/passwords`,
  `frontend/src/app/(seeker)/auto-apply/info/site-accounts.tsx`). It
  replaces the old Workday Sign-Up card, which only opened WorkIt's own
  extension (not part of HireLoop). Add Account saves one by hand
  (`POST /site-accounts`; a blank password makes a strong one), Show reads
  one password on request, Copy, Change (after the user changes it on the
  site) and Remove. Raymond asked for the password manager on 2026-12-10.

## Results
| Check | Result |
| --- | --- |
| Backend `tests/test_site_secrets.py`, `tests/test_site_accounts.py` (stack Postgres) | 31 passed |
| Backend `ruff check .` | clean |
| Migration offline `--sql` and applied by the stack's `migrate` | ok |
| Extension `npm test` / `npm run lint` | 53/53, clean |
| Extension `test:browser` (stand-in API) | 12/12 |
| Extension `test:e2e` (full compose stack, Chrome for Testing) | 26/26, incl. create account, reuse, sign-in, change-password left alone, DB holds no clear password, web card shows it |
| Frontend typecheck, eslint, prettier, `npm test` | clean, 271 passed |

## Not verified / open
- **No real job site was opened.** This sandbox's network blocks
  greenhouse.io, myworkdayjobs.com, icims.com, taleo.net and lever.co
  (proxy 403). The fixtures are hand-written in each system's style
  (`extension/test/fixtures/workday-create-account.html`,
  `workday-sign-in.html`, `icims-register.html`, `sign-in-plain.html`,
  `change-password.html`). Next step: allow a few hosts (or run on
  Raymond's machine) and fill a real Workday tenant's Create Account page,
  stopping before Create Account unless he approves that one site.
- Workday's real markup may differ from the fixture (its inputs are React
  and sit in a modal). If detection misses, add the real ids to
  `account.js`'s patterns and a fixture from a saved copy of the page.
- No key rotation tool (`key_version` is there for one).
- Greenhouse, Lever and Ashby don't ask for accounts, so this feature
  doesn't change them.
- The account is saved when the form is filled, not when the site
  confirms it. If the user abandons sign-up, the row stays; Remove it in
  the web app.

## How to pick up
Stack as in `2026-12-10-auto-apply-e2e.md` (`sh selfhost/supabase/generate-keys.sh`
first, so `SITE_ACCOUNTS_KEY` exists). Then in `extension/`:
`HIRELOOP_COMPOSE=$PWD/../selfhost/docker-compose.yml CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`.
Backend: `TEST_DATABASE_URL=postgresql://postgres:<POSTGRES_PASSWORD>@localhost:54322/postgres uv run pytest tests/test_site_accounts.py tests/test_site_secrets.py`.
