## ADDED Requirements

### Requirement: Application Answers shows no School Year
The Application Answers card SHALL NOT show a School Year section, and Screener Facts SHALL be one of the card's list of groups.

#### Scenario: The user opens Application Answers
- **WHEN** a signed-in user opens `/profile`
- **THEN** Screener Facts follows Communities in the same list, and there is no School Year section
