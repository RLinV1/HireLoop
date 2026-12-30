## MODIFIED Requirements

### Requirement: The extension lives in Chrome's side panel
The extension SHALL open in Chrome's own side panel, beside the page, from the
toolbar icon and its keyboard shortcut, unless the user chose to open it on
top of the page. In the side panel it SHALL draw nothing over the page except
the Autofill with HireLoop AI button and note. The panel SHALL offer connecting
to the server, signing in, the review with its Fill button, and Settings.

#### Scenario: What Settings offers
- **WHEN** the user opens Settings in the panel
- **THEN** it offers Connect Your AI, Email Notifications, the fill choices, the appearance, where HireLoop opens and the account links

#### Scenario: Open from the toolbar
- **WHEN** the user clicks the HireLoop toolbar icon and never changed where it opens
- **THEN** Chrome's side panel opens beside the page, and the page is not covered

#### Scenario: Fill with the shortcut
- **WHEN** the user presses Alt+Shift+F on an application
- **THEN** the panel opens in the place the user chose and the page is filled, with its review in that panel

## ADDED Requirements

### Requirement: Settings shows and opens email notifications
The side panel's Settings SHALL show whether HireLoop's notification emails are connected, from which address, and any reason they cannot be sent. Its button SHALL open Settings > Notifications on the user's HireLoop website, where the connection finishes. The extension SHALL NOT ask for an app password or start Google's sign-in.

#### Scenario: Coming back to Settings
- **WHEN** the user opens Settings or comes back to the panel
- **THEN** the state is read again

#### Scenario: A page asks
- **WHEN** a web page's script asks the extension for the state
- **THEN** it is refused; only the side panel gets it

#### Scenario: Not connected
- **WHEN** the server sends from the user's own Gmail and none is connected
- **THEN** the card says what HireLoop can email about and offers Connect Gmail

#### Scenario: Connected
- **WHEN** a Gmail is connected
- **THEN** the card names its address and offers Manage, and says so when it cannot send, its last send failed or every email is off

#### Scenario: The server sends the emails
- **WHEN** the server sends notification emails from its own address
- **THEN** the card says whether they are on and does not ask for Gmail

#### Scenario: The state cannot be read
- **WHEN** the server does not answer
- **THEN** the card says it could not check, and does not say Gmail is not connected

#### Scenario: No website address
- **WHEN** the server names no http or https website
- **THEN** the card shows no button and names Settings > Notifications in HireLoop

#### Scenario: Sign out while it is read
- **WHEN** the user signs out before the answer arrives
- **THEN** the answer is dropped
