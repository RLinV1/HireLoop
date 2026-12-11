# Tasks

## 1. Release Please

- [x] 1.1 Add `release-please-config.json` and `.release-please-manifest.json` at 0.1.0 and verify the json updaters change exactly the version fields (tried with release-please 17.12.0's GenericJson on each file)
- [x] 1.2 Add `.github/workflows/release.yml` (release PR, tag, GitHub Release, extension zip) and verify `node extension/scripts/package.mjs --out dist` builds the zip
- [x] 1.3 Add `CHANGELOG.md` with the 0.1.0 entry

## 2. Version check

- [x] 2.1 Add `.github/scripts/check-version.mjs` and `.github/workflows/versions.yml`; verify it passes at 0.1.0 and fails when one manifest is changed

## 3. Docs

- [x] 3.1 Write `docs/releases.md`, update `selfhost/README.md` (Upgrading), `extension/README.md` and `CLAUDE.md`; verify Prettier passes on them
- [x] 3.2 Add the session note `docs/sessions/2026-12-11-releases.md`

## Workflow follow-up

- Archive in the same pull request with `openspec archive add-versioned-releases --yes`.
- Raymond turns on "Allow GitHub Actions to create and approve pull requests".
