# 2026-12-16: per-address limits on connector setups and sign-ins

Found in the 2026-12-16 audit. Branch `fix/connector-sign-in-brake`, stacked
on `fix/connector-client-cap` (#162).

## What changed

`connector/server.py` checks two in-process brakes before handing `/register`
and `/authorize` to the MCP SDK's app: `registrations` (60 an hour per address)
and `sign_in_starts` (30 in ten minutes per address). Past either, a 429 with
`Retry-After` and `{"error": "slow_down"}`. Both reset when the API starts.

## Decisions

- The brake sits in `_Connector.__call__`, not in the SDK's handlers, so the
  SDK stays untouched.
- `/register` is called by Claude's and ChatGPT's servers, shared by many
  students, so its limit is higher; `oauth.MAX_CLIENTS` and its pruning bound
  the rows. `/authorize` is the student's browser.
- Reused `FailedAttempts` as a plain counter: every call counts.

## Checks

- New test in `backend/tests/test_connector.py` fails without the change.
- Full backend suite: 4169 passed, 144 skipped. `ruff check .` passes.
