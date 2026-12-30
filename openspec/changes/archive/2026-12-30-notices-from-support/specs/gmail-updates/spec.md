## ADDED Requirements

### Requirement: Google is asked only for the permission in use

HireLoop SHALL ask Google to read mail only for verification codes or stage suggestions, and to send mail only when the person's own Gmail sends their notification emails. The live site SHALL NOT ask to send mail. A Gmail connected only for reading SHALL NOT send.

#### Scenario: Codes on the live site

- **WHEN** a person turns on Fill Verification Codes From Gmail on the live site
- **THEN** Google asks to let HireLoop read mail, and not to send it

#### Scenario: Both on a self-hosted server

- **WHEN** a person whose Gmail sends their notifications turns on codes
- **THEN** Google asks for both

## MODIFIED Requirements

### Requirement: The live site says Google has not approved it

While Google has not approved the live site's Gmail permissions, the Fill Verification Codes From Gmail switch there SHALL say that Google shows a warning and that only 100 people can connect. The note SHALL go away once the person connects with Google. A self-hosted server SHALL NOT show it.

#### Scenario: Not connected with Google

- **WHEN** a person on the live site has no Gmail connected, or uses an app password
- **THEN** the note shows under the switch

#### Scenario: Connected with Google

- **WHEN** the person has connected Gmail with Google
- **THEN** the note is gone

#### Scenario: Self-hosted server

- **WHEN** the person uses a self-hosted server
- **THEN** the note does not show
