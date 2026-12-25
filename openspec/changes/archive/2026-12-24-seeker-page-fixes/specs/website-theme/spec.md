## ADDED Requirements

### Requirement: Labels stay readable in both themes

A label drawn on a fill that changes with the theme SHALL change with it, so it keeps its contrast in light and in dark. A fill that turns light in the dark theme SHALL NOT carry a fixed white label.

#### Scenario: The Waiting chart's tooltip in dark

- **WHEN** a student on the dark theme points at a column of the Home page's Waiting chart
- **THEN** its tooltip prints dark words on a light fill, readable as in the light theme
