## Why

The pending 0.15.0 release notes list several changes twice, for example "pick the resume a job gets before the fill, and have the AI answer from it" as 616916c and 364b3f2. Raymond: "the prerelease is duplicating them since i merge it", "only do once". Pull requests #107, #108, #109 and #114 to #119 were merged with "Create a merge commit". Each reached main as its own commits and as a merge commit whose message carries the pull request title, and Release Please lists both.

## What Changes

- New `.github/scripts/dedupe-release-notes.mjs`: drops a merge commit's line when that pull request's own commits are listed, and lists repeated text once, in the open release pull request's body and the newest `CHANGELOG.md` entry on its branch.
- `.github/workflows/release.yml` runs it after Release Please on every run, before the weekly merge. A failure leaves the notes as they were and stops nothing.
- `.github/workflows/versions.yml` runs its tests.
- Docs (`docs/releases.md`, root `CLAUDE.md`) say to squash-merge and give the repository settings that stop the repeats at the source.

## Impact

- `.github/scripts/`, `.github/workflows/release.yml`, `.github/workflows/versions.yml`, `docs/releases.md`, `CLAUDE.md`.
- Spec `releases`: "Release notes for each release" now lists each change once.
