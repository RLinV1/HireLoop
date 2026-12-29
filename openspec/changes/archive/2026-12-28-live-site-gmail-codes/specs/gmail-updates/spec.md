## MODIFIED Requirements

### Requirement: Reading Gmail is off until the user turns it on
HireLoop SHALL read a user's Gmail only after the user turns on suggested stage changes or verification codes and grants Google's permission to read mail. Each SHALL have its own switch, and neither SHALL turn the other on. HireLoop SHALL NOT read with an app password, and SHALL NOT offer suggested stage changes on the live site. The user SHALL be able to turn each one off. Disconnecting Gmail SHALL delete the suggestions still waiting.

#### Scenario: Gmail connected for notifications only
- **WHEN** a user connected Gmail and turned on neither suggestions nor verification codes
- **THEN** HireLoop reads none of their email

#### Scenario: Only verification codes are on
- **WHEN** a user turned on Fill Verification Codes From Gmail and not Suggest Stage Changes From Gmail
- **THEN** HireLoop reads Gmail for codes only and suggests no stage change

#### Scenario: The live site
- **WHEN** a user of the live site opens Settings > Notifications
- **THEN** Fill Verification Codes From Gmail is offered, off, when the server has a Google client
- **AND** Suggest Stage Changes From Gmail is not offered

### Requirement: The server says whether codes are on
The server SHALL tell the extension whether Fill Verification Codes From Gmail is on, off or not offered, without reading Gmail. It SHALL say on only when it would accept a check.

#### Scenario: On
- **WHEN** the applicant turned the switch on with Google sign-in
- **THEN** the answer is on

#### Scenario: Off
- **WHEN** the switch is off, or Gmail is not connected or uses an app password
- **THEN** the answer is off

#### Scenario: Not offered
- **WHEN** the server has no Google client
- **THEN** the answer says it is not offered
