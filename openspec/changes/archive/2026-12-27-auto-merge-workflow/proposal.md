## Why

Auto-merge is off on every new pull request until someone turns it on, and finished
ones sat waiting. GitHub has no setting that turns it on by default.

## What Changes

- A workflow turns on squash auto-merge when Raymond opens a pull request to `main` or
  marks a draft ready. Forks, other authors and the release pull request are skipped.
- It uses a personal token from the secret `AUTO_MERGE_TOKEN`, since a merge made with
  the workflow's own token would start no CI or deploy.

## Impact

`.github/workflows/auto-merge.yml` and `docs/ci.md`. No change to the app.
