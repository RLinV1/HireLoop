# website-accessibility Specification

## Purpose
What the website does so that people who use a screen reader, a keyboard or
large text, or who cannot tell colours apart, can use every page.

## Requirements

### Requirement: Controls and pages say what they are
Every website control SHALL have a name a screen reader can read, and every signed-in page SHALL have one main heading.

#### Scenario: A search filter on the Jobs page
- **WHEN** a screen reader reaches a search filter with two choices picked
- **THEN** it reads the filter's name and "2 selected"

#### Scenario: The Swipe tab
- **WHEN** the Swipe tab is open
- **THEN** "Auto Apply" is the page's main heading, as on the section's other tabs

### Requirement: Links in a paragraph do not rely on colour
A link inside a paragraph SHALL be underlined.

#### Scenario: A settings link in a sentence
- **WHEN** a sentence on the Auto Apply page links to Settings
- **THEN** the link is underlined

### Requirement: The activity chart can be worked from a screen reader
Home's activity chart SHALL tell a screen reader it is a chart that takes keys, so the arrow keys and Enter reach it, and SHALL say each day it lands on.

#### Scenario: Reading a day
- **WHEN** a screen reader user focuses the chart and presses an arrow key
- **THEN** the day and its number of applications are read

### Requirement: A row of tabs shows there are more
A row of tabs that scrolls sideways SHALL fade at each end that has more tabs past it, and SHALL keep the open tab clear of the fade.

#### Scenario: Admin on a phone
- **WHEN** the Admin page opens on a phone too narrow for its tabs
- **THEN** the right end of the row fades, and the open tab is whole

### Requirement: The intake's draft sheet takes the focus
On a narrow screen, the experience intake's draft sheet SHALL take the keyboard focus when it opens, SHALL close on Escape, and SHALL give the focus back to what opened it when it closes.

#### Scenario: Escape closes the sheet
- **WHEN** the user opens the draft sheet with the keyboard and presses Escape
- **THEN** the sheet closes and the focus is back on the draft's title
