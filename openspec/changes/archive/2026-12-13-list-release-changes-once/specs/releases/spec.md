## MODIFIED Requirements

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
