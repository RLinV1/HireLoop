# 2026-12-16: a full connector client list no longer locks students out

Found in the 2026-12-16 audit. Branch `fix/connector-client-cap`.

## What changed

`/register` is capped at `oauth.MAX_CLIENTS` (200) but nothing removed a
client, so 200 registrations, finished or not, refused every new Claude or
ChatGPT connection for good. `oauth._drop_unused_clients` now runs at the cap
and deletes clients older than `REQUEST_TTL` (ten minutes) that hold no live
token and no open sign-in; the cascade takes their expired tokens and sign-ins.

## Decisions

- Prune only at the cap, inside `register_client`, rather than on a schedule:
  same pattern as `authorize` dropping expired sign-ins.
- The ten-minute floor keeps a client that just registered and is mid
  sign-in.
- Not added: a per-address brake on `/register`. A burst can still fill the
  list for about ten minutes.

## Checks

- New test in `backend/tests/test_connector.py` fails without the change.
- Full backend suite: 4168 passed, 144 skipped. `ruff check .` passes.
