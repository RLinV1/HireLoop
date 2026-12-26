# Admin activity numbers

## What changed

- `applicant_profiles.last_seen_at` (migration `e4a9c2f7b135`, not applied by the agent), written by `get_current_account` (`backend/CLAUDE.md`, Auth).
- `GET /admin/activity` and a row of six tiles on the Admin page.

## Decisions

- The write runs on a task the request never waits for, so it can't slow or fail a request, or stall a full pool.
- Forms Filled counts `fill_events` as fill health does, so a Workday walk counts once.
- Users table unchanged: no Last Seen column.

## Left

- Totals are only as old as the column: online and active start from zero after the upgrade.
- Company accounts are not counted as online or active.
- Database tests run in CI only. The page was not looked at in a browser.

## Pick up

Apply the migration by starting the stack (`migrate` service).
