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
leaving out docs, tests, refactors and chores. Each change SHALL be listed
once, also when its pull request was merged with a merge commit.

#### Scenario: Release merged

- **WHEN** the release pull request for 0.3.0 is merged
- **THEN** tag `v0.3.0` and a GitHub Release named for it exist, with the pull request titles merged since 0.2.1 grouped as Features and Fixes

#### Scenario: Pull request merged with a merge commit

- **WHEN** a `feat:` pull request whose commit has the same title is merged with "Create a merge commit"
- **THEN** the pending release pull request and its `CHANGELOG.md` entry list that change once, from the pull request's own commit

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

### Requirement: Releases are grouped weekly

A merge to main SHALL only add its changes to the one pending release pull request and SHALL make no release. Once a week the Release workflow SHALL run that pull request's checks and SHALL NOT merge it. It SHALL be released, as one version, only when a person runs the workflow by hand, which merges it once its checks pass, or merges it themself. A merge holding only docs, test, refactor or chore commits SHALL open no release pull request.

#### Scenario: Several fixes in one week

- **WHEN** the last release is v0.12.2 and three `fix:` pull requests merge to main during the week
- **THEN** no tag is made at each merge, and the next approved release holds them together as v0.12.3

#### Scenario: Fixes and a feature in one week

- **WHEN** the last release is v0.12.2 and two `fix:` pull requests and one `feat:` pull request merge during the week
- **THEN** the next approved release is v0.13.0, whose notes list all three

#### Scenario: Weekly run waits for approval

- **WHEN** the weekly run starts while a release pull request is open
- **THEN** it runs that pull request's checks and ends with the pull request still open and no tag or release

#### Scenario: Release early

- **WHEN** someone runs the Release workflow from the Actions tab while a release pull request is open
- **THEN** that run merges it once its checks pass, and the tag with its GitHub Release exists when the run ends

#### Scenario: Nothing to release

- **WHEN** the weekly run starts and no release pull request is open
- **THEN** it ends without a tag or release

#### Scenario: Docs only

- **WHEN** only a `docs:` pull request merges to main
- **THEN** no release pull request is opened and no tag is made

### Requirement: Each release has plain notes for users

A `feat` or `fix` pull request SHALL carry a `What's New:` line of at most 240
characters in its description, or `What's New: none`, and SHALL fail the
Versions check without one. Before a release, the Release workflow SHALL write
that release's lines into the web app: at most five changes, and at most five
bug fixes apart. The web app SHALL read them from its own build and make no
outside request.

#### Scenario: Feature without a line

- **WHEN** a `feat` pull request has no `What's New:` line
- **THEN** the Versions check fails and says how to write one

#### Scenario: Release with features

- **WHEN** the release pull request for 0.21.0 holds a feature whose line is "Swipe right on a job to queue it."
- **THEN** What's New in 0.21.0 lists that line

#### Scenario: Only small fixes

- **WHEN** a release holds no feature and no pull request with a line
- **THEN** its entry reads "Fixes and small improvements."

### Requirement: Images on each release
Each release SHALL publish the API and web images for amd64 and arm64 under its version, and SHALL offer a Compose file that runs them without building. Building from source SHALL stay possible.

#### Scenario: Running a release without building
- **WHEN** a self-hoster starts the stack with the release Compose file
- **THEN** Compose downloads the images of that version and builds nothing

#### Scenario: Developing
- **WHEN** a developer starts the stack with `--build`
- **THEN** both images are built from their files

### Requirement: The website reads its settings when it starts
The web image SHALL read its public address, sign-in service, bot check key, logo client and extension link when it starts, on pages built ahead of time too. A setting left empty SHALL count as off.

#### Scenario: A new address
- **WHEN** a self-hoster changes `SITE_URL` and starts the stack again
- **THEN** the pages use the new address with no new build

### Requirement: The side panel says when a newer extension is out
Each time it opens, the side panel of an extension not installed from the Chrome Web Store SHALL ask the user's own HireLoop website for the newest released version and, when it is newer than the running one, SHALL name both versions and offer Get the Update. The extension SHALL NOT contact GitHub or download anything itself.

#### Scenario: A newer version is out
- **WHEN** the panel opens on 0.19.0 and the website names 0.20.0
- **THEN** it says HireLoop 0.20.0 is out and that the user has 0.19.0, and Get the Update opens the website's Set Up the Extension page

#### Scenario: Nothing to say
- **WHEN** the version is the same or older, or the website does not answer
- **THEN** the panel shows no notice and no error

#### Scenario: The files are already updated
- **WHEN** the panel offers Restart HireLoop because the files on the computer changed
- **THEN** the notice stays hidden

#### Scenario: Installed from the Chrome Web Store
- **WHEN** Chrome updates the extension itself
- **THEN** the panel does not ask the website

### Requirement: The side panel tells a Chrome Web Store install about updates
When Chrome has downloaded an update and is holding it back, the side panel SHALL name both versions and offer Update Now, which restarts the extension on the new version. After an update, the panel SHALL say once which version now runs. The extension SHALL make no request of its own for this.

#### Scenario: An update is waiting
- **WHEN** Chrome holds back an update to 0.21.0 and the panel is open or opens
- **THEN** it says HireLoop 0.21.0 is ready, and Update Now restarts HireLoop

#### Scenario: Just updated
- **WHEN** the panel first opens after the version changed
- **THEN** it says HireLoop was updated to that version, and does not say it again

#### Scenario: Reloaded on the same version
- **WHEN** the extension is reloaded and its version did not change
- **THEN** the panel says nothing
