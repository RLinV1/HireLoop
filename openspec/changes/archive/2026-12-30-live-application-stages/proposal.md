# Show application changes made outside the tab

## Why

The extension submits and tracks a job from another tab. The Tracker had the job as Applied, while a Jobs page already open still showed it as Queued until it was loaded again.

## What Changes

- An open HireLoop page reads the application stages again when its tab is shown, and every 15 seconds while it is visible.
- A changed job updates at once: an applied job leaves the Jobs page, and Home, the Tracker and Auto Apply are drawn again.

## Impact

A new route handler, `/api/application-stages`, and a watcher in the seeker layout. No API change and no migration.
