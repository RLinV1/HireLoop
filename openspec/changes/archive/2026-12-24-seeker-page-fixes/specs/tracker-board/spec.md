## ADDED Requirements

### Requirement: A meeting link is only a web address

An event's Join Meeting link SHALL be drawn only when its stored address is http or https.

#### Scenario: A stored meeting address that is not a web one

- **WHEN** an event's meeting address reads `javascript:alert(1)`
- **THEN** the application's page and the Calendar show the event with no Join Meeting link
