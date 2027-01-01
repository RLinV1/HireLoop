## ADDED Requirements

### Requirement: Codes connect to Google once
Fill Verification Codes From Gmail SHALL show a Connect button until Google lets HireLoop read the person's Gmail, and a switch after that. Turning the switch off and on again SHALL NOT open Google. When Google no longer accepts the permission, Connect SHALL show again.

#### Scenario: Not connected yet
- **WHEN** Google has not let HireLoop read the person's Gmail
- **THEN** the setting shows Connect, which opens Google

#### Scenario: Off and on again
- **WHEN** a connected person turns codes off, saves, and turns them on again
- **THEN** codes are on without a visit to Google

#### Scenario: Google took the permission back
- **WHEN** a code check fails because Google no longer accepts the sign-in
- **THEN** the setting shows Connect again

#### Scenario: The extension after Google took it back
- **WHEN** Google no longer accepts the permission and the extension's Settings are open
- **THEN** its Fill Verification Codes From Gmail box is not ticked, and ticking it opens Google

#### Scenario: Google is only busy
- **WHEN** Google refuses a code check because of too many requests or an outage
- **THEN** codes stay on
