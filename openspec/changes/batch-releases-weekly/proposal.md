## Why

Every merged feat, fix or perf became its own release: 20 versions in about 14 hours on 2026-12-12 (0.2.0 to 0.12.2). Raymond: "small updates shouldn't be a whole new version." He chose one automatic release a week.

## What Changes

- A push to main only opens or updates the one pending `chore: release X.Y.Z` pull request; it no longer merges it.
- Every Monday at 15:00 UTC, and on a manual run of the Release workflow, the workflow merges the pending release pull request, tags it and makes the GitHub Release with the extension zip.
- The workflow finds the pending release pull request by its `autorelease: pending` label, since Release Please reports no pull request when it had nothing new to add.
- Docs (`docs/releases.md`, root `CLAUDE.md`) describe weekly releases and how to release early.

## Impact

- `.github/workflows/release.yml`, `docs/releases.md`, `CLAUDE.md`.
- Spec `releases`: "Every update is released at once" is replaced by "Releases are grouped weekly".
