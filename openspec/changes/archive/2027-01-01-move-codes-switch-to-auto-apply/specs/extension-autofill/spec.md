## MODIFIED Requirements

### Requirement: The envelope checks Gmail once for each press
The panel's top bar SHALL have an envelope that checks the last 15 minutes of Gmail once for each press. It SHALL fill only a code whose email matches the page. Otherwise, or when the page has no box to fill, the panel SHALL show the code, its sender and Copy. It SHALL NOT press Verify. The envelope SHALL show only to a signed-in person whose server offers codes.

#### Scenario: The code matches the page
- **WHEN** the person presses the envelope on a page with an empty code box and the site's email holds a code
- **THEN** the code is filled and the panel names the sender

#### Scenario: The code is from another sender
- **WHEN** the code's email does not match the page
- **THEN** nothing is typed, and the panel shows the code, its sender and Copy

#### Scenario: No code
- **WHEN** no email of the last 15 minutes holds a code or a verification link for the page
- **THEN** the panel says so

#### Scenario: The switch is off
- **WHEN** the person presses the envelope with the switch off
- **THEN** the page's address is not sent, Settings > Auto Apply opens in HireLoop, and the panel says to turn on Fill Verification Codes From Gmail there

#### Scenario: The server does not offer codes
- **WHEN** the server does not offer codes, is too old to say, or the setting cannot be read
- **THEN** the envelope stays hidden
