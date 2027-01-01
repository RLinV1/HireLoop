## Why

The 2026-12-31 audit found three loose ends in self-hosting (issue #700). When sign-in failed, the smoke test cleaned up with `DELETE /auth/me` and no token, got 401 and left the throwaway account. It counted a working password sign-in as "auto-confirmed", so the emailed link was checked only because CI happened to set `AUTH_AUTOCONFIRM=false`. And Grafana took `${GRAFANA_PASSWORD:-}`, so an `.env` made before that setting existed started Grafana as admin/admin on the local port.

## What Changes

- The smoke test deletes the account through the Supabase admin API with `SERVICE_ROLE_KEY` when sign-in fails. The key is never printed.
- `--require-email-confirm` fails the run when the new account signs in before its emailed link is opened. CI passes it.
- Grafana's container refuses to start with an empty password and says to run `generate-keys.sh` again. A required Compose variable (`:?`) was not used: Compose checks it on every start, even with the profile off, so the default stack and the live deploys would stop.

## Impact

`selfhost/smoke_test.py`, `selfhost/docker-compose.yml` (Grafana's entrypoint), `.github/workflows/ci.yml`, docs. No migration. A self-hoster with monitoring on and no `GRAFANA_PASSWORD` sees Grafana stop until they run `generate-keys.sh`.
