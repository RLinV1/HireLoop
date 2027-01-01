# 2027-01-01: Smoke test cleanup, the emailed-link check and Grafana's password (#700)

- **Cleanup:** when sign-in fails, `selfhost/smoke_test.py` deletes its account with `DELETE /auth/v1/admin/users/{id}` at the Supabase gateway and `SERVICE_ROLE_KEY` from `.env`. Deleting the auth user takes the profile row by cascade. The key is sent only there and any error text is stripped of it before printing.
- **`--require-email-confirm`:** a sign-in that works before the Mailpit link fails the run. CI's Compose stack job passes it (the stack starts with `AUTH_AUTOCONFIRM=false`).
- **Grafana:** its entrypoint is a short `sh` check in front of the image's `/run.sh`: an empty `GF_SECURITY_ADMIN_PASSWORD` exits 1 with a message to run `generate-keys.sh` again.

**Decided:** not `${GRAFANA_PASSWORD:?...}`. Compose (checked with v5.8.1) checks a required variable in every service, even one whose profile is off, so an `.env` without it would stop the default stack and the live deploys. `test_no_optional_service_needs_a_variable_to_start_the_stack` keeps it that way. The image's entrypoint (`/run.sh`, no CMD, Alpine with `/bin/sh`) was read from the 13.4.1 image config; a Grafana upgrade that changes it breaks this and shows in CI's monitoring step.

**Tests:** `backend/tests/test_selfhost_smoke_test.py` runs the script against a faked stack (stdlib only). Compose config was checked here with and without `GRAFANA_PASSWORD`, profile on and off. The container itself was not run here (no Docker daemon); CI's monitoring step runs it.

**Left:** a Grafana that refuses restarts in a loop (`restart: unless-stopped`) until the password is set.
