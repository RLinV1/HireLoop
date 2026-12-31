## Why

Promotions, account deletions and waitlist decisions were only in the server's logs, which the main admin cannot read in the app (issue 586).

## What Changes

- One row for each promotion, revocation, account deletion and waitlist decision: who, what, which account, when
- An Activity tab on the Admin page, for the main admin only
- Rows are removed after a year, and the privacy page says so

## Impact

A table `admin_actions` with row level security on (migration `e85b1a3c6d92`), one route, one tab. No app change: the Admin page is the website's.
