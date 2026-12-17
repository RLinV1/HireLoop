## ADDED Requirements

### Requirement: A student holds one personal token even when two are made at once
Making a personal MCP token SHALL leave the student with exactly one live personal token, even when two are made at the same moment. Making a student's first personal token SHALL succeed when another student makes theirs at the same moment.

#### Scenario: Two tokens made at once
- **WHEN** a student makes two personal tokens at the same moment
- **THEN** one stays live and the other is revoked

#### Scenario: The first tokens ever made at once
- **WHEN** the first two personal tokens are made at the same moment
- **THEN** neither request fails
