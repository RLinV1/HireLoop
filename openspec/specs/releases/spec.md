# releases Specification

## Purpose

Gives HireLoop one version number for the web app, API and extension, and
tells the people who run it what each release changed.

## Requirements

### Requirement: Version follows commit types

The release SHALL raise the version from the Conventional Commit types merged
since the last release: a fix or perf raises the patch number and a feat
raises the minor number. Below 1.0.0 a breaking change raises the minor
number.

#### Scenario: Fixes only

- **WHEN** the last release is 0.2.0 and only `fix:` pull requests were merged since
- **THEN** the release pull request proposes 0.2.1

#### Scenario: A feature

- **WHEN** the last release is 0.2.1 and a `feat:` pull request was merged since
- **THEN** the release pull request proposes 0.3.0

### Requirement: One version everywhere

Every file that carries HireLoop's version SHALL hold the same number as the
release manifest, and a pull request that breaks this SHALL fail its checks.

#### Scenario: Extension manifest drifts

- **WHEN** a pull request sets `extension/manifest.json` to a version different from `.release-please-manifest.json`
- **THEN** the Versions check fails and names the file

### Requirement: Release notes for each release

Each release SHALL add a dated `CHANGELOG.md` entry and a GitHub Release with
the same notes, listing features, fixes, speed changes and reverts, and
leaving out docs, tests, refactors and chores.

#### Scenario: Release merged

- **WHEN** the release pull request for 0.3.0 is merged
- **THEN** tag `v0.3.0` and a GitHub Release named for it exist, with the pull request titles merged since 0.2.1 grouped as Features and Fixes

### Requirement: Extension zip on each release

Each GitHub Release SHALL attach the Chrome extension zip built from that
release's tag, named with the version.

#### Scenario: Download the extension

- **WHEN** a self-hoster opens the Release for v0.3.0
- **THEN** it offers `hireloop-extension-0.3.0.zip`, whose manifest version is 0.3.0

### Requirement: Web app shows its version

The web app's account menu SHALL show the running HireLoop version, linked to
the repository's list of releases.

#### Scenario: Open the account menu

- **WHEN** a signed-in user running 0.2.0 opens the account menu
- **THEN** its last line reads "HireLoop v0.2.0" and links to the Releases page

### Requirement: Update notice

When a GitHub Release newer than the running version exists, the account menu
SHALL say so and link to that release's notes. With no newer release, no
answer from GitHub, or the check turned off, it SHALL show no notice.

#### Scenario: Newer release out

- **WHEN** the running version is 0.2.0 and the latest release is v0.3.0
- **THEN** the menu adds "v0.3.0 is out: see what's new", linked to the v0.3.0 release

#### Scenario: Already current

- **WHEN** the running version equals the latest release
- **THEN** the menu shows only the version line

#### Scenario: GitHub unreachable

- **WHEN** GitHub does not answer within 3 seconds
- **THEN** the menu shows only the version line and opens without waiting

### Requirement: Update check can be turned off

The update check SHALL contact only GitHub's public API, at most once every 12
hours per web server, and SHALL make no request when `UPDATE_CHECK` is `off`.

#### Scenario: Check turned off

- **WHEN** `UPDATE_CHECK=off` is set in `selfhost/.env`
- **THEN** the web server never contacts api.github.com and the menu shows only the version line

### Requirement: Extension shows its version

The extension's popup SHALL show the extension's version beside its name.

#### Scenario: Open the popup

- **WHEN** a user opens the popup of extension 0.2.0
- **THEN** the header reads "HireLoop v0.2.0"

### Requirement: Every update is released at once

Each merge to main that holds a feat, fix, perf or revert commit SHALL be
released as its own version in the same workflow run, with no person merging
a release pull request. A merge holding only docs, test, refactor or chore
commits SHALL make no release.

#### Scenario: A fix merges

- **WHEN** the last release is v0.2.0 and a `fix:` pull request merges to main
- **THEN** the Release workflow merges the `chore: release 0.2.1` pull request and tag `v0.2.1` with its GitHub Release exists when the run ends

#### Scenario: Docs only

- **WHEN** only a `docs:` pull request merges to main
- **THEN** no release pull request is opened and no tag is made
