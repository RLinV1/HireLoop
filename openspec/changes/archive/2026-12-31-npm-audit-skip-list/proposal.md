# A skip list for the npm audit

## Why

`main` requires the npm audits, but `ci.yml` said they only report. One new high advisory with no fixed release would block every pull request, and `npm audit` cannot skip one advisory. The Python audit already has a dated skip list (issue #701).

## What Changes

- `.github/scripts/npm-audit.mjs` runs `npm audit` and honours `SKIP_UNTIL`, a list of `GHSA-id=last-day`. A skip ends by itself.
- The audits and Trivy stay required, and the comments and docs now say so.

## Impact

- CI and docs only. Job names and the ruleset do not change.
