## MODIFIED Requirements

### Requirement: The demo video has a page linked from the header
The site SHALL show the animated demo film at `/demo`, not on the home
page. The film SHALL start muted and be a file the app serves itself.

#### Scenario: Opening the demo page from the header
- **WHEN** a visitor presses "Demo" in the header
- **THEN** `/demo` opens with the film

#### Scenario: The home page
- **WHEN** a visitor opens `/`
- **THEN** no demo video is on the page

## REMOVED Requirements

### Requirement: Job sites scroll as a bar
**Reason**: The list moved to the home page (Raymond's call, 2026-12-28).
**Migration**: None.
