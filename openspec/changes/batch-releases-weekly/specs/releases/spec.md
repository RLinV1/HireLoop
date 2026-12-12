## REMOVED Requirements

### Requirement: Every update is released at once

**Reason**: One release per merge made a new version for every small change (20 in 14 hours).
**Migration**: Changes now wait in the pending release pull request and ship together each week (see "Releases are grouped weekly").

## ADDED Requirements

### Requirement: Releases are grouped weekly

A merge to main SHALL only add its changes to the one pending release pull request and SHALL make no release. Once a week, and whenever someone runs the Release workflow by hand, the workflow SHALL merge the pending release pull request and release it as one version, with no person merging it. When no release pull request is open, that run SHALL make no release. A merge holding only docs, test, refactor or chore commits SHALL open no release pull request.

#### Scenario: Several fixes in one week

- **WHEN** the last release is v0.12.2 and three `fix:` pull requests merge to main during the week
- **THEN** no tag is made at each merge, and the next weekly run releases them together as v0.12.3

#### Scenario: Fixes and a feature in one week

- **WHEN** the last release is v0.12.2 and two `fix:` pull requests and one `feat:` pull request merge during the week
- **THEN** the weekly run makes one release, v0.13.0, whose notes list all three

#### Scenario: Release early

- **WHEN** someone runs the Release workflow from the Actions tab while a release pull request is open
- **THEN** that run merges it, and the tag with its GitHub Release exists when the run ends

#### Scenario: Nothing to release

- **WHEN** the weekly run starts and no release pull request is open
- **THEN** it ends without a tag or release

#### Scenario: Docs only

- **WHEN** only a `docs:` pull request merges to main
- **THEN** no release pull request is opened and no tag is made
