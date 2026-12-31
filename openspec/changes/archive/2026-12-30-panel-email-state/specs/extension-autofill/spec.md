## MODIFIED Requirements

### Requirement: Settings shows and opens email notifications
The side panel's Settings SHALL show whether HireLoop's notification emails are connected, from which address, and any reason they cannot be sent. Turn On Emails SHALL turn on all three kinds in the panel. Connect Gmail SHALL open Settings > Notifications on the user's HireLoop website in a small window, where the connection finishes, and Manage SHALL open it in a tab. The extension SHALL NOT ask for an app password or start Google's sign-in.

#### Scenario: Coming back to Settings
- **WHEN** the user opens Settings or comes back to the panel
- **THEN** the state is read again

#### Scenario: A switch turned on beside the open panel
- **WHEN** Settings is open in the panel and the user turns on an email on the website
- **THEN** the card shows it within a few seconds, without a click in the panel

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

#### Scenario: Turning the emails on
- **WHEN** the server sends the emails, every email is off and the user presses Turn On Emails
- **THEN** all three kinds are turned on without leaving the panel, and a refused save shows its reason and leaves them off

#### Scenario: Gmail connected only for codes
- **WHEN** the server sends the emails, every email is off and a Gmail is connected
- **THEN** the card says every email is off and that the Gmail is only for verification codes

#### Scenario: The state cannot be read
- **WHEN** the server does not answer
- **THEN** the card says it could not check, and does not say Gmail is not connected

#### Scenario: No website address
- **WHEN** the server names no http or https website
- **THEN** the card shows no Connect Gmail or Manage button and names Settings > Notifications in HireLoop

#### Scenario: Sign out while it is read
- **WHEN** the user signs out before the answer arrives
- **THEN** the answer is dropped
