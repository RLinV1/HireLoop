# 2026-12-31: CI failures that passed

## What changed

- `scrape-jobs.yml`: `defaults.run.shell: bash` (pipefail), so a failed `trim_feed` piped into `tee` fails its step. `persist-credentials: false` on checkout: the repository is public, so its two `git fetch` calls need no token, and the publish step already pushes with `GH_TOKEN` in its URL.
- `android-emulator.yml`, `desktop-stack.yml`: `compose build migrate web` (the api image comes from `migrate`'s build).

## Left

- The scrape job only runs on its schedule or by hand, so this pull request's checks don't run it. The next scheduled run is the test. If the repository ever goes private, its two fetches need the token again.
- Filed for Raymond's call: the npm audit and Trivy jobs are listed as report-only in `ci.yml` but `docs/ci.md` says every CI job is required.
