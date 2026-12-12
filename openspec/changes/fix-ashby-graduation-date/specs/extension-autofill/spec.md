## ADDED Requirements

### Requirement: A graduation date field gets the date, not the degree
The extension SHALL match a field whose label names a graduation or
completion date to the graduation date, even when the label also mentions a
degree.

#### Scenario: Ashby's graduation date with degree help text
- **WHEN** a text field is labelled "Graduation Date or Anticipated Graduation Date For most recent or in progress degree."
- **THEN** it is matched to graduation, not degree

#### Scenario: A plain degree question
- **WHEN** a select is labelled "Highest degree earned"
- **THEN** it is matched to degree
