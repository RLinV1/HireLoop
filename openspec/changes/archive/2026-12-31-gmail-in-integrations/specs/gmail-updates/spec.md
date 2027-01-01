## ADDED Requirements

### Requirement: Gmail is connected in Integrations
Settings > Integrations SHALL hold the Gmail connection, first in its list, and SHALL say what Gmail is used for. On the live site that is verification codes only. Settings > Notifications SHALL hold the switches in this order: Fill Verification Codes From Gmail, Follow-Up Suggestions, Application Submitted, New Matches, Needs Your Input, Errors.

#### Scenario: The live site
- **WHEN** a person on the live site opens Settings > Integrations
- **THEN** Gmail's row says it is only needed to fill verification codes

#### Scenario: Connected for sending only
- **WHEN** a self-hosted server sends from a connected Gmail that it may not read
- **THEN** Integrations shows one Gmail row with Allow Verification Codes, not a second connection

#### Scenario: Gmail is disconnected
- **WHEN** a person disconnects Gmail in Integrations and opens Notifications
- **THEN** the verification codes row asks them to connect Gmail in Integrations

## MODIFIED Requirements

### Requirement: Settings helps a self-hoster set up Google sign-in
On a self-hosted server with no Google client, Settings > Integrations SHALL offer Copy Setup Prompt, a text the person can give an AI tool. The prompt SHALL tell the tool never to ask for or print a secret. While Gmail is connected with Google on a self-hosted server, the Gmail row SHALL say that a Google app in Testing mode needs a new sign-in every 7 days. The live site SHALL show neither.

#### Scenario: No Google client
- **WHEN** a person opens Settings > Integrations on a self-hosted server with no Google client and presses Copy Setup Prompt
- **THEN** the same text as in `docs/gmail-notifications.md` is copied

#### Scenario: The live site
- **WHEN** a person opens Settings > Integrations on the live site
- **THEN** neither the prompt nor the 7-day line is shown

### Requirement: The live site says Google has not approved it

While Google has not approved the live site's Gmail permissions, Gmail's row in Settings > Integrations there SHALL say that Google shows a warning and that only 100 people can connect. The note SHALL go away once the person connects with Google. A self-hosted server SHALL NOT show it.

#### Scenario: Not connected with Google

- **WHEN** a person on the live site has no Gmail connected, or uses an app password
- **THEN** the note shows under Gmail's row

#### Scenario: Connected with Google

- **WHEN** the person has connected Gmail with Google
- **THEN** the note is gone

#### Scenario: Self-hosted server

- **WHEN** the person uses a self-hosted server
- **THEN** the note does not show

### Requirement: A Gmail connect error uses HireLoop's own words
When connecting Gmail fails, Settings > Integrations SHALL show one of HireLoop's own sentences, chosen by a short code in the address. It SHALL NOT show text taken from the address.

#### Scenario: Google's consent was refused
- **WHEN** a person cancels on Google's page
- **THEN** Settings says that the Google sign-in was cancelled

#### Scenario: A crafted link
- **WHEN** a person opens a link to Settings whose error holds any other text
- **THEN** Settings says that Gmail sign-in failed and to try Connect again, and does not show that text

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
- **WHEN** Google no longer accepts the permission and the extension's Settings are open
- **THEN** its Fill Verification Codes From Gmail box is not ticked, and ticking it opens Google

#### Scenario: Google is only busy
- **WHEN** Google refuses a code check because of too many requests or an outage
- **THEN** codes stay on
