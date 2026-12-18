## Why

`main` now requires 14 checks before a merge (the `Main checks` ruleset, 2026-12-18). The release pull request gets no check results, because GitHub holds runs on a pull request opened with the workflow's own token. The weekly release merge would be refused, and a personal repository cannot exempt GitHub Actions from a ruleset.

## What Changes

- On the weekly or manual run, the Release workflow starts CI, OpenSpec and Versions on the release branch, waits for them, and merges only when all pass and `main` has not moved.
- `openspec.yml` and `versions.yml` can be started by hand.
- `docs/ci.md` lists the required checks and their rules; `docs/releases.md` describes the new step.

## Impact

`.github/workflows/`, `.github/scripts/` and docs. The release job gets `actions: write`. A release takes about 16 minutes longer. No app behavior changes.
