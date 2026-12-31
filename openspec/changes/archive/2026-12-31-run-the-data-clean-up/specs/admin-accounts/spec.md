## ADDED Requirements

### Requirement: Old records are deleted on time
The stack SHALL delete, after each round of its `jobs` service, records older than the period set for their kind, and SHALL log only how many. Unread notifications SHALL stay. A failed clean-up SHALL NOT stop the round. The privacy page SHALL name the periods.

#### Scenario: A record past its period
- **WHEN** a round ends and a read notification is more than 90 days old
- **THEN** it is deleted

#### Scenario: The clean-up fails
- **WHEN** the database refuses the clean-up
- **THEN** the round's jobs are kept and the next round tries again
