## ADDED Requirements

### Requirement: Home recommends the desktop app
On a computer-wide window Home SHALL show a card that recommends the desktop app and opens the Desktop App page at `/desktop`. The page SHALL offer the newest release's installers for Mac, Windows and Linux and say what each system asks the first time. Home SHALL NOT show the card inside HireLoop's own apps.

#### Scenario: Opening the page from Home
- **WHEN** a person presses Try the Desktop App on Home
- **THEN** the Desktop App page opens with installers for Mac, Windows and Linux

#### Scenario: Inside the desktop app
- **WHEN** Home opens in HireLoop's desktop or phone app
- **THEN** the card is not there

#### Scenario: An old address
- **WHEN** a person opens `/auto-apply/desktop`
- **THEN** the Desktop App page opens
