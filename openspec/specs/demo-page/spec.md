# demo-page Specification

## Purpose

The "See HireLoop work" page at `/demo`: the narrated demo video and an
honest list of which job sites the extension fills. Recording steps:
`frontend/docs/demo-video.md`.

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

### Requirement: Job sites scroll as a bar
The demo page SHALL show the job sites as cards in a row that drifts sideways,
pauses while pointed at, and stands still (scrollable by hand) when the
visitor asks for reduced motion.

#### Scenario: A visitor reads a card
- **WHEN** the pointer rests on the job sites bar
- **THEN** the bar stops moving

### Requirement: Placeholder reviews are marked as examples
Every review on the demo page that is not from a real person SHALL carry an
"Example review" tag and name no real person.

#### Scenario: The placeholder reviews
- **WHEN** a visitor opens `/demo`
- **THEN** each review card shows "Example review" and a generic "Sample user" attribution

### Requirement: The demo video is sharp and shows the side panel
The demo video SHALL be at least 1920 pixels wide and show the extension's
side panel beside the page while the extension fills a form.

#### Scenario: The extension part of the video
- **WHEN** the video reaches the extension filling an application
- **THEN** the side panel's review shows to the right of the page
