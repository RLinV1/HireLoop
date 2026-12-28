## ADDED Requirements

### Requirement: Each round adds the snapshot's Workday jobs

Each round SHALL add the newest snapshot's Workday jobs posted in the last two weeks that the stack does not hold. A job the stack holds, open or closed, SHALL be left as it is. `JOBS_SNAPSHOT=0` or an empty `JOBS_SNAPSHOT_URL` SHALL turn this off.

#### Scenario: A job the stack could not reach
- **WHEN** the snapshot holds a recent US Workday job the stack has never seen
- **THEN** the round adds it to the Jobs page

#### Scenario: A job the stack closed
- **WHEN** the snapshot holds a Workday job the stack has closed
- **THEN** the job stays closed

#### Scenario: Turned off
- **WHEN** `JOBS_SNAPSHOT` is `0`
- **THEN** no snapshot is downloaded
