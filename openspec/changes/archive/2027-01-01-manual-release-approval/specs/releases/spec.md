## MODIFIED Requirements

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
