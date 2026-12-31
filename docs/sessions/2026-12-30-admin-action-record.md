# 2026-12-30: A record of admin actions

Issue 586.

- A deletion is recorded after the account is erased, so a failed deletion leaves no record. The other actions are recorded in the same transaction as the change.
- The record copies both emails: it has to name an account that is gone. The privacy page says so.
- Nothing in this repo runs `app/scripts/purge_old_data.py`, so the rules in `services/retention.py` are not applied. This table removes its own rows past a year when it writes a new one.

Left: decide whether to run the purge job. Other open pull requests add migrations after the same one; after one merges, point the next one's `down_revision` at it.
