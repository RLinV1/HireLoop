## MODIFIED Requirements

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
