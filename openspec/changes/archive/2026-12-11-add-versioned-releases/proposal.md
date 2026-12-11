# Proposal

## Why

Raymond asked for version control based on updates. HireLoop has no version
numbers, tags or release notes, so a self-hoster cannot tell what changed or
which version they run, and the extension's version never moves.

## What Changes

- Release Please (GitHub Actions) keeps a release pull request that raises one
  app version and writes `CHANGELOG.md` from Conventional Commit titles.
- Merging it tags `vX.Y.Z`, makes a GitHub Release and attaches the Chrome
  extension zip.
- The version lives in `.release-please-manifest.json` and is written into the
  root, frontend and extension `package.json`, both `package-lock.json` files
  and `extension/manifest.json`. A CI check fails when they disagree.
- `CHANGELOG.md` starts with 0.1.0: everything built before releases.
- Docs: `docs/releases.md`, the Upgrading section of `selfhost/README.md`,
  `extension/README.md`, and a `CLAUDE.md` rule on pull request titles.

Pull request: `feat(release): numbered releases with a changelog`.

Out of scope: showing the version in the app and extension and an "update
available" notice (next change).

## Capabilities

### New Capabilities

- `releases`: how HireLoop is numbered, released and described to the people
  who run it.

### Modified Capabilities

None.

## Impact

- New: `release-please-config.json`, `.release-please-manifest.json`,
  `CHANGELOG.md`, `.github/workflows/release.yml`,
  `.github/workflows/versions.yml`, `.github/scripts/check-version.mjs`,
  `docs/releases.md`.
- Root `package.json` renamed from `workit-repo` to `hireloop`.
- One-time GitHub setting: allow Actions to create pull requests.
- No runtime, schema or network changes in the stack.
