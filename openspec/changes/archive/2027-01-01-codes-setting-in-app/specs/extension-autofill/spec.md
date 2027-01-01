## REMOVED Requirements

### Requirement: The panel's Settings turns verification codes on
**Reason**: The setting is only in HireLoop.
**Migration**: Settings > Notifications in HireLoop.

## MODIFIED Requirements

### Requirement: The extension lives in Chrome's side panel
The extension SHALL open in Chrome's own side panel, beside the page, from the
toolbar icon and its keyboard shortcut, unless the user chose to open it on
top of the page. In the side panel it SHALL draw nothing over the page except
the Autofill with HireLoop AI button and note. The panel SHALL offer connecting
to the server, signing in, the review with its Fill button, and Settings.

#### Scenario: What Settings offers
- **WHEN** the user opens Settings in the panel
- **THEN** it offers Connect Your AI, the fill choices, the appearance, where HireLoop opens and the account links

#### Scenario: Open from the toolbar
- **WHEN** the user clicks the HireLoop toolbar icon and never changed where it opens
- **THEN** Chrome's side panel opens beside the page, and the page is not covered

#### Scenario: Fill with the shortcut
- **WHEN** the user presses Alt+Shift+F on an application
- **THEN** the panel opens in the place the user chose and the page is filled, with its review in that panel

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
- **THEN** the page's address is not sent, and the panel says to turn on Fill Verification Codes From Gmail in HireLoop, with a button that opens Settings > Notifications there

#### Scenario: The server does not offer codes
- **WHEN** the server does not offer codes, is too old to say, or the setting cannot be read
- **THEN** the envelope stays hidden
