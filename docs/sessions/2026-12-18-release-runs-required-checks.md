# 2026-12-18: main requires checks, and the release runs them

Branch `ci/release-runs-required-checks`.

## What changed

- Raymond asked for required checks on `main`. The `Main checks` ruleset requires 14, with no exemptions.
- The Release workflow runs those checks on its own pull request before the weekly merge (`docs/releases.md`).

## Decisions

- An exemption for GitHub Actions was tried first. GitHub refuses it on a personal repository.
- The release stops when `main` moves during the checks. A change merged in that time would be inside the tag but in no release notes.

## Left

- Not run on GitHub yet. The first proof is a manual Release run or the one on Monday 2026-12-21 at 15:00 UTC, and either publishes the pending release. This must be merged before then.
- The dependency audits and the Trivy scan are meant to only report (`continue-on-error` in `ci.yml`), but they are in the required list. Whether a failed one blocks a merge is not tested.

## Pick up

`node --test .github/scripts/run-release-checks.test.mjs`.
