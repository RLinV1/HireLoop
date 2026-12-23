## Why

The weekly release run of 2026-12-21 did not ship 0.16.0. Its `workflow_dispatch` runs of CI, OpenSpec and Versions all passed on the release commit, but the `Main checks` ruleset counts only the pull request's own runs, which GitHub holds for approval, and refused the merge ("14 of 14 required status checks are expected").

## What Changes

- Before the merge, the Release workflow approves the release pull request's held CI, OpenSpec and Versions runs on the head commit, once each, and waits for them. It no longer starts its own runs.
- If GitHub refuses the approval, the run stops with a message that says to approve the waiting runs on the pull request and run the workflow again.
- `docs/releases.md` describes the new step.

## Impact

`.github/scripts/run-release-checks.mjs`, its tests and docs. The job already has `actions: write`. No app behavior changes.
