# Spec Delta

## ADDED Requirements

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
