# 2026-12-10: security review of stored secrets

## What was reviewed

Four read-only reviews, then fixes with tests:

- Password manager (`site_accounts`, `services/site_secrets.py`,
  `SITE_ACCOUNTS_KEY`).
- Gmail credentials (`services/gmail.py`, `routers/gmail.py`,
  `GMAIL_ENCRYPTION_KEY`, OAuth).
- The MCP server at `/mcp`: `hl_` personal tokens, OAuth (`connector/`).
- Extension auth and messaging, CORS, JWT checks, `selfhost/` defaults and
  published ports. The extension's fill code was out of scope.

**No high-severity issue was found.** Crypto (AES-256-GCM with fresh nonces
and row-bound AAD; Fernet), key handling (no default or fallback key; the
stack refuses to start without generated secrets), per-user authorization
(no IDOR found), token storage (sha256 of 256-bit tokens), JWT checks (ES256
or RS256 only, aud/iss/exp), extension messaging (sender id checks, no
`externally_connectable`) and port binding (all `127.0.0.1`) all held up.

## What changed

- **Gmail (medium):** the OAuth callback gave a bare 500 on a Google network
  error, a non-JSON reply or a malformed `id_token`. These now become
  `GmailRefused`, and a last `except` redirects to Settings. The `id_token`'s
  `aud` and `iss` are now checked. OAuth state lives 5 minutes, not 10.
- **Password manager (low):** `sign_in_url` drops the query, fragment and
  userinfo before it is stored unsealed. A duplicate insert race returns the
  winning row (`for-page`) or 409 (add by hand), not 500. Sign In skips a
  row that won't open instead of failing every account on the site.
  `load_key` refuses a key with fewer than 8 distinct bytes. The seal format
  and key are unchanged, so existing data still opens.
- **MCP (low):** the personal-token client can no longer start an OAuth
  sign-in (`get_client` hides it; `authorize` refuses it). `/register` is
  capped at 200 clients. The consent page labels a client name as chosen by
  the app unless the redirect goes to claude.ai or claude.com.

All backend tests pass with a database: 3245 passed, 131 skipped.

## Decisions

- `CONNECTOR_LOOPBACK_REDIRECTS` stays `true` in Compose. The API binds to
  `127.0.0.1`, and Claude Code's sign-in needs it. Someone who publishes
  the API on a network should turn it off (already in `docs/claude-mcp.md`).
- MCP DNS-rebinding protection stays off: `/mcp` needs a bearer token a web
  page does not have.

## Still open (low)

All closed on 2026-12-10, see `2026-12-10-security-followups.md`.

- No rate limit on `POST /autofill/session` (password guessing) or on
  `PUT /gmail/app-password` (an SMTP-login oracle from the server's IP).
  Compose sets none of GoTrue's `GOTRUE_RATE_LIMIT_*` variables.
- Gmail OAuth state is a signed JWT not bound to the browser (a cookie
  nonce would close login-CSRF).
- `/notify` accepts any http(s) link; mail still only goes to the user's own
  address.
- No cap or audit on password reveals (a stolen token can read them all).
- The `docker exec -e HIRELOOP_TOKEN=hl_...` line in the docs puts the token
  in shell history; documenting `--env-file` would be better.
- The remaining Next.js API routes and the extension's `window.postMessage`
  listeners were not reviewed.

## How to pick up

Database tests need pgvector 0.7 or newer (see `backend/CLAUDE.md`, Tests).
The open items above are independent; each fits a small PR.
