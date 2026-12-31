## REMOVED Requirements

### Requirement: Home fits one screen on a computer

**Reason**: Raymond asked for a full-width Activity grid under the matches, which needs more height than one laptop screen.
**Migration**: Replaced by "Home puts matches beside the profile and activity below".

### Requirement: Home's activity days are large enough to read

**Reason**: Activity left the narrow side column.
**Migration**: Replaced by "Home's activity shows a readable year".

## ADDED Requirements

### Requirement: Home puts matches beside the profile and activity below

On a computer, Home SHALL show its numbers, then top matches beside a profile card of the same height, then activity across the full width. It SHALL show five top matches, and up to eight where the window is tall enough to show them and activity without scrolling.

#### Scenario: A computer window
- **WHEN** an applicant with five matches opens Home in a page area 1280 pixels wide
- **THEN** all five matches show beside the profile, the two cards end at the same height, and activity is under both

### Requirement: Home's activity shows a readable year

Home's activity SHALL show its chart above a row of four numbers. The chart SHALL show as many recent weeks, ending today, as fit with each day at least about 12 pixels wide, up to a year. Its numbers SHALL cover the whole year.

#### Scenario: A computer
- **WHEN** Home opens in a page area 1280 pixels wide
- **THEN** the chart shows the whole year across the card, with the four numbers under it

#### Scenario: A phone
- **WHEN** Home opens on a phone 390 pixels wide
- **THEN** the chart shows about the last 26 weeks, and Past Year still counts every application of the year
