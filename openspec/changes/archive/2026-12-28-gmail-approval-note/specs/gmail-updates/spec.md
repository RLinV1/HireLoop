## ADDED Requirements

### Requirement: The live site says Google has not approved it

While Google has not approved the live site's Gmail permissions, the Gmail row in Settings there SHALL say that Google shows a warning and that only 100 people can connect. The note SHALL go away once the person connects with Google. A self-hosted server SHALL NOT show it.

#### Scenario: Not connected with Google

- **WHEN** a person on the live site has no Gmail connected, or uses an app password
- **THEN** the Gmail row shows the note

#### Scenario: Connected with Google

- **WHEN** the person has connected Gmail with Google
- **THEN** the note is gone

#### Scenario: Self-hosted server

- **WHEN** the person uses a self-hosted server
- **THEN** the note does not show
