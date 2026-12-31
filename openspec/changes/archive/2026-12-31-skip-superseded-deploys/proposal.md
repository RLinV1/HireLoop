## Why

Each green CI run on `main` deployed, so 42 merges in two days made 15 deploys of the live site. Most were replaced minutes later by a newer one.

## What Changes

- Both deploy workflows first look for a newer CI run on `main`. If one has passed, is running or is waiting, they skip this commit, because the newer one includes it
- A deploy started by hand is never skipped

## Impact

`.github/workflows/deploy.yml`, `.github/workflows/deploy-gcp.yml` and docs. No feature changes. If the newer commit then fails CI, nothing deploys until the next green run or a deploy by hand.
