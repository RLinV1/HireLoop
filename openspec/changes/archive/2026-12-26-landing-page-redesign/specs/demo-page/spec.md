## ADDED Requirements

### Requirement: The demo video has a page linked from the header
The site SHALL show the animated demo film at `/demo`, not on the home
page, with a list of which hiring systems the extension fills and whether
each was checked on a live posting or only on practice pages. The film SHALL
start muted and be a file the app serves itself.

#### Scenario: Opening the demo page from the header
- **WHEN** a visitor presses "Demo" in the header
- **THEN** `/demo` opens with the film and the "Which job sites it works on" list

#### Scenario: The home page
- **WHEN** a visitor opens `/`
- **THEN** no demo video is on the page

## REMOVED Requirements

### Requirement: The demo video has its own page
**Reason**: Replaced by the same rule with the link in the header instead of the footer.
**Migration**: None.

### Requirement: Placeholder reviews are marked as examples
**Reason**: The demo page no longer shows reviews. Real ones are on the landing page.
**Migration**: None.
