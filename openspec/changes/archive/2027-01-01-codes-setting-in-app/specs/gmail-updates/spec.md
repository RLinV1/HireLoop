## MODIFIED Requirements

### Requirement: Codes connect to Google once
Fill Verification Codes From Gmail SHALL show a Connect button, which opens Settings > Integrations, until Google lets HireLoop read the person's Gmail, and a switch after that. Turning the switch off and on again SHALL NOT open Google. When Google no longer accepts the permission, Connect SHALL show again.

#### Scenario: Not connected yet
- **WHEN** Google has not let HireLoop read the person's Gmail
- **THEN** the setting says to connect Gmail in Integrations, and Connect opens that page

#### Scenario: Off and on again
- **WHEN** a connected person turns codes off, saves, and turns them on again
- **THEN** codes are on without a visit to Google

#### Scenario: Google took the permission back
- **WHEN** a code check fails because Google no longer accepts the sign-in
- **THEN** the setting shows Connect again

#### Scenario: The extension after Google took it back
- **WHEN** Google no longer accepts the permission and the person presses the extension's envelope
- **THEN** it says to turn the setting on in HireLoop

#### Scenario: Google is only busy
- **WHEN** Google refuses a code check because of too many requests or an outage
- **THEN** codes stay on
