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
- **WHEN** a user of the live site opens Settings > Auto Apply
- **THEN** Fill Verification Codes From Gmail is offered, off, when the server has a Google client
- **AND** Suggest Stage Changes From Gmail is not offered in Notifications

### Requirement: Gmail is connected in Integrations
Settings > Integrations SHALL hold the Gmail connection, first in its list, and SHALL say what Gmail is used for. On the live site that is verification codes only. Settings > Notifications SHALL hold the switches in this order: Follow-Up Suggestions, Application Submitted, New Matches, Needs Your Input, Errors. Settings > Auto Apply SHALL hold Fill Verification Codes From Gmail, and Notifications SHALL link to it.

#### Scenario: The live site
- **WHEN** a person on the live site opens Settings > Integrations
- **THEN** Gmail's row says it is only needed to fill verification codes

#### Scenario: Connected for sending only
- **WHEN** a self-hosted server sends from a connected Gmail that it may not read
- **THEN** Integrations shows one Gmail row with Allow Verification Codes, not a second connection

#### Scenario: Gmail is disconnected
- **WHEN** a person disconnects Gmail in Integrations and opens Settings > Auto Apply
- **THEN** the verification codes row asks them to connect Gmail in Integrations
