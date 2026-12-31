## ADDED Requirements

### Requirement: Selected applications change in one request
Status and Delete on a selection SHALL send the selected applications together, up to 200 in a request, and SHALL say how many could not be changed. The others SHALL still change.

#### Scenario: Fifty rows move
- **WHEN** the applicant selects 50 applications and picks Interviewing
- **THEN** one request moves them

#### Scenario: One row is gone
- **WHEN** one of the selected applications no longer exists
- **THEN** the others move, and the message says one could not be moved
