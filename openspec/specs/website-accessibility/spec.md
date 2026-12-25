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
