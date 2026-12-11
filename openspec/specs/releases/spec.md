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
