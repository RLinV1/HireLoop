## ADDED Requirements

### Requirement: Home does not promote the apps
Home SHALL NOT show a card or suggestion for the desktop app or the Chrome extension. The landing page offers both.

#### Scenario: Opening Home without the extension
- **WHEN** a signed-in person without the extension or the desktop app opens Home
- **THEN** Home shows no suggestion for either

### Requirement: The Desktop App page offers the installers
The Desktop App page at `/desktop` SHALL offer the newest release's installers for Mac, Windows and Linux and say what each system asks the first time.

#### Scenario: An old address
- **WHEN** a person opens `/auto-apply/desktop`
- **THEN** the Desktop App page opens

## REMOVED Requirements

### Requirement: Home recommends the desktop app
**Reason**: The landing page already offers it.
**Migration**: The Desktop App page stays at `/desktop`.

### Requirement: Home suggests the Chrome extension
**Reason**: The landing page already offers it.
**Migration**: Help and the extension pages keep the set-up steps.
