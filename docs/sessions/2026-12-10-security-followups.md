# 2026-12-10: security review follow-ups

Closes the "Still open" items of `2026-12-10-security-review.md`, and renames
the fill panel heading.

## What changed

- **Rate limits.** New `backend/app/services/rate_limit.py`
  (`FailedAttempts`, 429 with `Retry-After`). `POST /autofill/session`
  keeps its 5-per-15-minutes brake per email and adds 30 per 15 minutes per
  client address. `PUT .../gmail/app-password` allows 5 Gmail refusals per
  applicant in 10 minutes. The limiter is per process and resets on restart.
- **GoTrue.** `selfhost/docker-compose.yml` now sets
  `GOTRUE_RATE_LIMIT_EMAIL_SENT`, `_VERIFY`, `_TOKEN_REFRESH`, `_OTP`, `_SSO`.
  `GOTRUE_RATE_LIMIT_HEADER` stays unset (it needs a trusted proxy header).
- **Gmail OAuth login CSRF.** The API callback no longer finishes the flow.
  It redirects to the web app's `/settings/notifications/gmail-finish`, which
  calls `POST /applicants/{id}/gmail/oauth/complete` with the signed-in
  user's token. The API refuses a state that names another applicant. A
  nonce cookie was not used: start runs as a Next server action and the
  callback lands on the API host, so a cookie would not reliably reach it.
  The Google redirect URI is unchanged.
- **Password reveals.** 30 per 10 minutes for the web "Show", 150 per 10
  minutes shared by the extension's `for-page` and `sign-in`. Each reveal is
  logged in the new `site_account_reveals` table (migration `c4d9e1a7b602`,
  RLS on, no policies). The Password Manager shows "Password last shown".
- **`/notify` links.** Rejected with 422 for userinfo, non-http(s), over
  2048 characters, spaces or control characters, or a bad host. The email
  prints "Link goes to: <host>".
- **Claude token.** The popup's Claude Desktop config passes the `hl_` token
  in `env` and uses a bare `-e HIRELOOP_TOKEN`, so the token is not in argv.
  `docs/claude-mcp.md` shows `--env-file` for shell use.
- **Review of Next.js API routes and extension listeners.** No high or
  medium issues. Two routes gave a 500 on a bad JSON body; they now answer
  400 (`frontend/src/lib/read-json.ts`). A test pins that the extension has
  no `postMessage` or page message listener.
- **Fill panel** heading now reads "HireLoop".

## Tests

Backend 2319 passed, 1096 skipped (no Postgres with pgvector 0.7 in this
sandbox: GitHub and apt.postgresql.org are blocked). Extension 65 passed.
Frontend 281 passed, typecheck clean, ruff clean. **The database tests for
this change have not run yet**: `tests/test_gmail.py`,
`tests/test_site_accounts.py`, `tests/test_autofill*.py`.

## Still open

- Run the database tests above on a machine with Docker
  (`backend/CLAUDE.md`, Tests).
- The `claude mcp add ... --header "Authorization: Bearer hl_..."` line the
  popup shows for Claude Code still puts the token in shell history.
- Only "last shown" is exposed; the full reveal trail is in the table only.
- Rerun `extension/store/make-assets.mjs` so store screenshots show the new
  panel heading.
- Confirm in real Claude Desktop that the `env` form of the config works.
