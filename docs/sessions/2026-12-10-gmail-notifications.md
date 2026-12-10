# 2026-12-10: Gmail notifications

## What changed
- **Each user connects their own Gmail** in Settings > Notifications, with a
  Google app password (SMTP, no Google Cloud setup) or, when the self-hoster
  sets `GOOGLE_OAUTH_CLIENT_ID`/`_SECRET`, Sign In With Google (scope
  `gmail.send` only). Emails go from their Gmail to their Gmail.
- **Notices:** application submitted and failed (`POST .../finish`), needs
  your input (`PUT .../fill` moving into `needs_you`), plus a test email and
  `POST /applicants/{id}/gmail/notify` for the extension's own forms. Each
  kind can be switched off.
- **Backend:** `services/gmail.py`, `routers/gmail.py`, `schemas/gmail.py`,
  model `gmail_connections` + migration `b3e9d1f04a27` (RLS on, no policies),
  settings `GMAIL_ENCRYPTION_KEY`, `GOOGLE_OAUTH_CLIENT_ID`,
  `GOOGLE_OAUTH_CLIENT_SECRET`; `cryptography` is now a direct dependency.
- **Frontend:** `gmail-card.tsx` on the Notifications section and
  `lib/gmail-actions.ts` (server actions with the Bearer token).
- **Self-host:** `generate-keys.sh` writes `GMAIL_ENCRYPTION_KEY`; compose
  passes the three settings to `api`; `.env.example`, `selfhost/README.md`
  and `NO-PHONE-HOME.md` updated. Setup guide: `docs/gmail-notifications.md`.

## Decisions
- Secrets are Fernet tokens under a key in `selfhost/.env`; never returned by
  any route, never logged. Losing the key only means users reconnect.
- Sending is best effort, in a background task with its own session, so Gmail
  being down never fails an application write. `last_error` tells the user.
- Plain-text emails, no remote images or tracking. Recipient is always the
  connected address itself (no "send to" field), so a stolen session can't
  turn it into a spam relay.
- OAuth `state` is a signed 10-minute JWT; not bound to the browser (limit
  written up in the doc). Fine for a single-user self-host.

## Verified
- `uv run pytest tests/test_gmail.py` 15 passed (local pgvector container);
  auto-apply route tests 51 passed; `ruff check .` clean; migration checked
  offline with `--sql` and on a throwaway local database.
- Frontend: Prettier, ESLint, `tsc --noEmit`, `npm test` pass.

## Not verified / open
- No real Gmail send: the sandbox can't reach Google and has no account.
  First real check: connect with an app password and press Send Test Email.
- The card was not opened in a browser.
- The extension does not call `/gmail/notify` yet; the auto-apply thread can
  call it after a fill it doesn't report through `/finish`.
- Google keeps OAuth refresh tokens only 7 days while the consent screen is
  in Testing.

## How to pick up
Apply the migration (`docker compose -f selfhost/docker-compose.yml up -d
migrate`), re-run `selfhost/supabase/generate-keys.sh`, restart `api`, then
follow `docs/gmail-notifications.md`.
