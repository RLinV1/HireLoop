# Spec Delta

## ADDED Requirements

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
