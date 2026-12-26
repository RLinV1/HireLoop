# Admin stats and feedback

## What changed

- Admin > Stats: charts by day and a table by hiring system (`GET /admin/stats`). It replaces the six totals above the tabs and `GET /admin/activity`.
- `/feedback` (Send Feedback in the profile menu) and Admin > Feedback. Migration `a7d2e5c8f461`, not applied by the agent.
- Chart axis labels use the theme's grey again. Recharts 3 renamed the class the shared chart styled, so they were `#666`, hard to read in dark.

## Decisions

- Daily active users reuse `daily_counts` with kind `active`, one row per account and day: no new table, and the 30-day purge already fits the longest range.
- One plain chart per number, never two scales on one chart. Failures are red, the rest one colour.
- Feedback is a page, not a dialog, so the apps' menus can link to it.

## Left

- Daily active users start from zero on the day of the upgrade.
- Database tests run in CI only. The tabs were looked at on a static page with made-up numbers.

## Pick up

Apply the migration by starting the stack (`migrate` service).
