## ADDED Requirements

### Requirement: The envelope shows an emailed verification link
When a press of the envelope finds no code but the page's own site emailed a verification link, the panel SHALL show the email's sender, the link's host and a button. The link SHALL open only when the person presses the button, after the extension checks again that it is https and on the page's host or its hiring system. The automatic wait SHALL NOT show or open a link, and no page SHALL be able to get it. The link SHALL NOT be saved.

#### Scenario: Workday emails a link
- **WHEN** the person presses the envelope on a Workday page and Workday emailed a link to activate the account there
- **THEN** the panel shows the sender, the host and Open Verification Link, and nothing opens until it is pressed

#### Scenario: The page changes
- **WHEN** the tab or its page changes, the person signs out or the panel closes
- **THEN** the link is gone from the panel

#### Scenario: The link is for another site
- **WHEN** the server answers a link that is not on the page's host or its hiring system
- **THEN** the panel shows no link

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
- **THEN** the panel says which setting to turn on, and the page's address is not sent

#### Scenario: The server does not offer codes
- **WHEN** the server does not offer codes, is too old to say, or the setting cannot be read
- **THEN** the envelope stays hidden
