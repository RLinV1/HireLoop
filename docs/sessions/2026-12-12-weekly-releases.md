# 2026-12-12: weekly releases

## What changed

- `.github/workflows/release.yml`: a push to main now only opens or updates
  the pending `chore: release X.Y.Z` pull request. A weekly schedule (Mondays
  15:00 UTC) and a manual run merge it and make the release. The merge step
  finds the pull request by its `autorelease: pending` label.
- `docs/releases.md`, root `CLAUDE.md` and the `releases` spec say the same.

## Decisions

- Raymond (2026-12-12): "small updates shouldn't be a whole new version".
  He picked "once a week, automatically" over "only when I press release"
  and "once a day". This replaces his 2026-12-11 choice of one version per
  update, which made 20 releases in about 14 hours.
- The label lookup is needed because release-please-action reports no `pr`
  output when the pending pull request is already up to date
  (release-please 16 `manifest.js` returns undefined for an unchanged pull
  request), which is the usual case on the weekly run.

## What is left

- The first weekly run is Monday 2026-12-14 15:00 UTC. Check that it merges
  the release pull request and attaches the extension zip. Until then, any
  change merged after v0.12.2 waits in one release pull request.
- GitHub turns off scheduled workflows after 60 days with no repository
  activity; a push to main turns them on again.

## How to pick up

Read `docs/releases.md`. To release early, run the Release workflow from the
Actions tab on `main`.
