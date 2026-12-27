## Why

The API still served WorkIt's desktop app, which is not part of HireLoop.
Nothing in this repo called those routes, and one of them spent model tokens.

## What Changes

- Remove these routes, with the services, prompts, scripts, settings and tests
  only they used:
  - `/apply-app`: `usage`, `GET profile`, `profile/upload`, `engine`,
    `engine-key`, `types`, `ask`, `prompt` and `reports`
  - `/extension/rules` and `/extension/rules/token`
  - `/admin/apply-reports` and `/admin/rules-anomalies`
- Stop making the unused `ApplyEngine` storage bucket on new stacks.

## Impact

- Kept: signing in through the website, Application Info's own answers, the
  switch that turns a hiring system off, and the fill report pages.
- No migration. The old tables stay, and so do their retention rules, so no
  stored data is deleted by this change.
