# demo-page Specification

## Purpose

TBD - created by archiving change add-demo-page. Update Purpose after archive.

## Requirements

### Requirement: The demo video has its own page
The site SHALL show the narrated demo video at `/demo`, not on the home
page, with a list of which hiring systems the extension fills and whether
each was checked on a live posting or only on practice pages.

#### Scenario: Opening the demo page from the footer
- **WHEN** a visitor presses "See HireLoop work" at the bottom of the footer
- **THEN** `/demo` opens with the video and the "Which job sites it works on" list

#### Scenario: The home page
- **WHEN** a visitor opens `/`
- **THEN** no demo video is on the page
