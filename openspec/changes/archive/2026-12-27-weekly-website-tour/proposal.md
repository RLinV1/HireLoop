## Why

The website tour takes about 30 minutes and ran on every pull request that touched the website. Raymond found that far too long.

## What Changes

- The tour runs on Mondays at 09:00 UTC, before the weekly release, and by hand. It no longer runs on pull requests or on pushes to `main`.

## Impact

`.github/workflows/website-tour.yml` and its docs. It was never a required check. A broken page or a drop under 80% coverage can go unseen for up to a week.
