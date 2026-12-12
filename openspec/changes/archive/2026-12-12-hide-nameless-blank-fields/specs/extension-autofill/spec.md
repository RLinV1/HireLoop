## ADDED Requirements

### Requirement: The review panel lists only optional blank fields it can name

The review panel SHALL leave out of "Optional fields left blank" any field that has no label, aria label, placeholder, name or known meaning.

#### Scenario: A nameless optional field is left blank

- **WHEN** a page has an optional field with no label, name or known meaning and the saved data does not answer it
- **THEN** the panel does not list it under "Optional fields left blank"

#### Scenario: A named optional field is left blank

- **WHEN** an optional field labelled "Website" is left blank
- **THEN** the panel lists "Website" under "Optional fields left blank"
