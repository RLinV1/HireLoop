## Why

The connector's `/register` and `/authorize` take no sign-in, and each call keeps a row: a registered client, or a sign-in waiting on the student's consent. Nothing limited how often one address could call them, so anyone could fill the client list (see `fix-connector-client-cap`) in one burst, or add sign-in rows without end within their ten-minute lifetime.

## What Changes

- `connector/server.py`: two in-process per-address brakes in front of the MCP SDK's app. `/register`: 60 calls an hour. `/authorize`: 30 calls in ten minutes. Past that, a 429 with `Retry-After` and an OAuth-style `slow_down` error. Checked and counted with no await between, so calls sent at once count.
- The brakes reset when the API starts, as the other in-process brakes do.

## Impact

- Backend only. Setting up Claude or ChatGPT takes one call to each route.
- `/register` comes from Claude's and ChatGPT's own servers, which many students share, so its limit is the higher one; the client cap still bounds rows.
- Per process: each API worker counts on its own, like the sign-in brake.
- Stacked on `fix/connector-client-cap` (#162).
- Tests: `test_one_address_can_register_and_start_sign_ins_only_so_often` in `backend/tests/test_connector.py` (fails without the change).
