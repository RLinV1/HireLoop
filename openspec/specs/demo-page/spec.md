# demo-page Specification

## Purpose

The "See HireLoop work" page at `/demo`: the animated demo film and an
honest list of which job sites the extension fills. Rendering steps:
`frontend/docs/demo-film.md`.

## Requirements

### Requirement: Job sites scroll as a bar
The demo page SHALL show the job sites as cards in a row that drifts sideways,
pauses while pointed at, and stands still (scrollable by hand) when the
visitor asks for reduced motion.

#### Scenario: A visitor reads a card
- **WHEN** the pointer rests on the job sites bar
- **THEN** the bar stops moving

### Requirement: The demo video is sharp and shows the side panel
The demo film SHALL be at least 1920 pixels wide and show the extension's
side panel beside the filled form.

#### Scenario: The extension part of the video
- **WHEN** the film reaches the review after the extension fills an application
- **THEN** the side panel's review shows to the right of the form

### Requirement: The demo film follows one application
The demo film SHALL show a job found on the Jobs page, a resume tailored to
it, Auto Apply opening applications that the extension fills, a written
question drafted by HireLoop AI, a person pressing Submit, and the Tracker
following the application. The product screens SHALL come from the real web
app and extension. The film and the text beside it SHALL say that the people
and companies are made up, and no real job site SHALL be used.

#### Scenario: The Auto Apply part of the film
- **WHEN** the film reaches Auto Apply
- **THEN** the extension fills the form and the pointer labelled "You" presses Submit

#### Scenario: A visitor wants to know if the data is real
- **WHEN** a visitor opens `/demo`
- **THEN** the text above the film says the people and companies are made up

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

### Requirement: The demo film matches the product
The demo film SHALL show HireLoop's current logo and SHALL end with the website's address. It SHALL say that HireLoop covers many fields of work and runs on the website, in Chrome, on computers and on phones.

#### Scenario: The film's last card
- **WHEN** the film ends
- **THEN** it shows the current logo, gethireloop.me and a line saying the data is made up
