## Why

Every push to `main` updates the release pull request, and each update started Desktop app, Desktop app against the Compose stack and Extension in Chromium on it, because it changes `desktop/` and `extension/` version numbers. GitHub held those runs for approval, nothing approved them, and at the weekly merge they ended as failures with no jobs, so the release commit showed red. CI's desktop dependency audit left out dev dependencies, and the desktop app has nothing else, so it checked nothing.

## What Changes

- The three workflows' jobs skip on `release-please--*` branches, and `run-release-checks.mjs` approves their held runs on the release commit, without waiting, so they end as skipped.
- The desktop row of the npm audit reads the whole lockfile. The desktop `overrides` move tar to 8.2.3 and minimatch to 11.0.31, which clears the 8 advisories that audit found.
- Dependabot also watches the Dockerfiles' base images, the Compose files' images and the Terraform providers.

## Impact

CI, the release script, Dependabot and the desktop build tools only. No required check changes name. Nothing users see changes.
