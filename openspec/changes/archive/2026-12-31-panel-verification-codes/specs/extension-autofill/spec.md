## MODIFIED Requirements

### Requirement: The extension lives in Chrome's side panel
The extension SHALL open in Chrome's own side panel, beside the page, from the
toolbar icon and its keyboard shortcut, unless the user chose to open it on
top of the page. In the side panel it SHALL draw nothing over the page except
the Autofill with HireLoop AI button and note. The panel SHALL offer connecting
to the server, signing in, the review with its Fill button, and Settings.

#### Scenario: What Settings offers
- **WHEN** the user opens Settings in the panel
- **THEN** it offers Connect Your AI, the fill choices, Fill Verification Codes From Gmail where the server offers it, the appearance, where HireLoop opens and the account links

#### Scenario: Open from the toolbar
- **WHEN** the user clicks the HireLoop toolbar icon and never changed where it opens
- **THEN** Chrome's side panel opens beside the page, and the page is not covered

#### Scenario: Fill with the shortcut
- **WHEN** the user presses Alt+Shift+F on an application
- **THEN** the panel opens in the place the user chose and the page is filled, with its review in that panel

## REMOVED Requirements

### Requirement: Settings shows and opens email notifications

**Reason**: Its state was mistaken for the verification codes switch, and the emails are set on the website.
**Migration**: Use the website's Settings > Notifications for the emails.

## ADDED Requirements

### Requirement: The panel's Settings turns verification codes on
The side panel's Settings SHALL show Fill Verification Codes From Gmail with the state the server gives, where the server offers it. Turning it on SHALL open Google's sign-in through the user's HireLoop website in a small window when Google's consent is needed, and the box SHALL be on only once the server says so. Turning it off SHALL save in the panel. Only the side panel SHALL change it. The extension SHALL NOT ask for a password or start Google's sign-in itself.

#### Scenario: Turning it on
- **WHEN** the switch is off and the user ticks the box
- **THEN** a small window opens Google's sign-in, and the box is ticked within a few seconds of the user agreeing

#### Scenario: Turned on beside the open panel
- **WHEN** the user changes the switch on the website while the panel's Settings is open
- **THEN** the box follows within a few seconds

#### Scenario: Not offered or not readable
- **WHEN** the server has no Google client or does not answer
- **THEN** the setting is not shown

#### Scenario: A refused change
- **WHEN** the server refuses the change
- **THEN** the box goes back and the panel says why
