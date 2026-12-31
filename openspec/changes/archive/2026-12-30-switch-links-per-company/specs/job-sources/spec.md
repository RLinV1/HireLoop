## ADDED Requirements

### Requirement: Employer links switch during the round

A stored Jobright job SHALL take its employer's link as soon as its company's boards
are read and stored, without waiting for the round to end.

#### Scenario: The round stops early
- **WHEN** a company's boards were all read and stored, and an update of the site stops the round after that
- **THEN** that company's jobs already link to the employer and keep those links
