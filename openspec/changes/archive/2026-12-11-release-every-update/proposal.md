# Proposal

## Why

Raymond chose that every update gets its own version. Until now the release
pull request waited for someone to merge it, so changes piled up unreleased.

## What Changes

- The Release workflow merges its own `chore: release X.Y.Z` pull request as
  soon as Release Please opens or updates it, then runs Release Please again
  to tag the version, make the GitHub Release and attach the extension zip.
- `docs/releases.md` and `CLAUDE.md` say so.

Pull request: `feat(release): release every update as its own version`.

Out of scope: the GitHub setting that lets Actions open pull requests (Raymond
turns it on).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `releases`: each releasable merge is released at once.

## Impact

- `.github/workflows/release.yml`, `docs/releases.md`, `CLAUDE.md`.
