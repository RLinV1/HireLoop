## Why

A scan of the repo found three pieces of code that nothing uses.

## What Changes

- Remove `lib/notification-groups.ts`, which only forwarded to the shared UI for
  its own test. The test moves beside the code it tests.
- Remove `sameOrder` from the skill groups. Only its test called it.
- Remove the `SUPABASE_SCHEMAS` list from Alembic's `env.py`. Nothing read it.

## Impact

No behavior changes. Features archived on purpose stay (`frontend/docs/screens.md`).
