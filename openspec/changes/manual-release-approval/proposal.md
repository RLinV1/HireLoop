## Why

The Release workflow merged and released the pending version by itself every Monday. Raymond wants to approve each release, with the checks still run for him (2027-01-01).

## What Changes

- The Monday run still runs the release pull request's checks, then stops without merging.
- Running the Release workflow by hand is the approval: it merges the release pull request once its checks pass and makes the release, as before.
- Merging the release pull request by hand still makes the release too.

## Impact

`.github/workflows/release.yml` and the docs. No app code, no migration. With no approval, the release pull request stays open and keeps collecting changes.
