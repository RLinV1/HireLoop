## Why

Admins saw six totals above every tab and nothing over time, and people had no way to tell the admins what is wrong or missing.

## What Changes

- A Stats tab on the Admin page: Online Now, Jobs in Progress, a chart a day for active users, new users, applications filled and sent, failures and fields left to the user, and a table by hiring system. It replaces the row of six totals.
- Send Feedback in the profile menu, and a Feedback tab where admins read it and mark it done.

## Impact

New `feedback` table (migration `a7d2e5c8f461`) and `POST /feedback`, `GET`/`PUT /admin/feedback`, `GET /admin/stats`. `GET /admin/activity` goes. `daily_counts` gains an `active` row per account and day, kept 30 days as its others are.
