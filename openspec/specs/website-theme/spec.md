# website-theme Specification

## Purpose

Lets a student use the website in a light or a dark theme, following their
computer or their own pick, while pages drawn for white stay light.

## Requirements

### Requirement: The website has a light and a dark theme

The website SHALL draw its app screens in a dark palette when the student picks Dark, or picks System on a computer set to dark, and SHALL keep the pick in the browser.

#### Scenario: System follows the computer

- **WHEN** the pick is System and the computer switches to dark
- **THEN** the open page turns dark without a reload

#### Scenario: A pick outlasts a reload

- **WHEN** the student picks Light on a computer set to dark and reloads
- **THEN** the page draws light from the first paint

### Requirement: Pages drawn for white stay light

The landing page and the sign-in pages SHALL stay light whatever the pick.

#### Scenario: Signed out on a dark computer

- **WHEN** a visitor on a computer set to dark opens the landing page
- **THEN** it draws in its light palette

### Requirement: Labels stay readable in both themes

A label drawn on a fill that changes with the theme SHALL change with it, so it keeps its contrast in light and in dark. A fill that turns light in the dark theme SHALL NOT carry a fixed white label.

#### Scenario: The Waiting chart's tooltip in dark

- **WHEN** a student on the dark theme points at a column of the Home page's Waiting chart
- **THEN** its tooltip prints dark words on a light fill, readable as in the light theme
