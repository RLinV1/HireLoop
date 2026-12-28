## MODIFIED Requirements

### Requirement: Each round adds the snapshot's Workday jobs

Each round SHALL add the newest snapshot's Workday and iCIMS jobs posted in the last two weeks that the stack does not hold, before it reads the public lists. A job the stack holds under the same link or posting number, open or closed, SHALL be left as it is. `JOBS_SNAPSHOT=0` or an empty `JOBS_SNAPSHOT_URL` SHALL turn this off.

#### Scenario: A job the stack could not reach
- **WHEN** the snapshot holds a recent US Workday or iCIMS job the stack has never seen
- **THEN** the round adds it to the Jobs page

#### Scenario: A job the stack closed
- **WHEN** the snapshot holds a Workday job the stack has closed
- **THEN** the job stays closed

#### Scenario: The same posting under another link
- **WHEN** Simplify's copy of a job is stored and the snapshot holds the same posting number on the same site under another link
- **THEN** no second job is added

#### Scenario: A job Jobright already listed
- **WHEN** the round adds a job whose company, title and place match an open Jobright job that no user works with
- **THEN** the same round closes Jobright's copy

#### Scenario: Turned off
- **WHEN** `JOBS_SNAPSHOT` is `0`
- **THEN** no snapshot is downloaded

## ADDED Requirements

### Requirement: A home computer can add Workday and iCIMS jobs

A person with push access SHALL be able to read the Workday and iCIMS boards from their own computer, at the usual pace and within robots.txt, and send the jobs to GitHub with one command. The next snapshot SHALL include the recent ones it lacks.

#### Scenario: Jobs read at home
- **WHEN** a person runs the command and it finds recent Workday jobs the snapshot lacks
- **THEN** the next Scrape jobs run adds them to the snapshot

#### Scenario: A file that cannot be read
- **WHEN** the file sent from home is broken
- **THEN** the snapshot is published without it
