## ADDED Requirements

### Requirement: The desktop app finds text on the page
Edit > Find SHALL open a bar above the website that searches the page shown, says which match is marked and how many there are, and goes to the next and the previous one. Escape or Done SHALL close it and give the website the whole window again.

#### Scenario: Text on the page
- **WHEN** a person presses Cmd+F or Ctrl+F and types a word on the page
- **THEN** a match is marked and the bar shows its number and the count

#### Scenario: Text not on the page
- **WHEN** the page doesn't hold the typed text
- **THEN** the bar says there are no matches

#### Scenario: Done
- **WHEN** the person presses Escape
- **THEN** the bar closes and the website fills the window
