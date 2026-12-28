## ADDED Requirements

### Requirement: Home does not promote the apps
Home SHALL NOT show a card or suggestion for the desktop app or the Chrome extension. The landing page offers both.

#### Scenario: Opening Home without the extension
- **WHEN** a signed-in person without the extension or the desktop app opens Home
- **THEN** Home shows no suggestion for either

### Requirement: Old desktop app addresses open the Download page
The website SHALL have no separate Desktop App page. `/desktop` and the older addresses for it SHALL redirect to `/download`, which offers the newest release's installers for Mac, Windows and Linux.

#### Scenario: An old address
- **WHEN** a person opens `/desktop` or `/auto-apply/desktop`
- **THEN** the Download page opens

## REMOVED Requirements

### Requirement: Home recommends the desktop app
**Reason**: The landing page already offers it.
**Migration**: `/desktop` redirects to `/download`.

### Requirement: Home suggests the Chrome extension
**Reason**: The landing page already offers it.
**Migration**: Help and the extension pages keep the set-up steps.
