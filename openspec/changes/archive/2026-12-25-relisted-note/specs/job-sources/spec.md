## ADDED Requirements

### Requirement: The job page says when a job was listed again
When a job's posting date from one source moves forward by more than 7 days, or Jobright lists a copy of the job more than 7 days newer than its first, the import SHALL keep the job's first date and its newest. The job's page SHALL then show both. The first date SHALL never move. A date that changes because another source took the job over, or that a site changes on every edit, SHALL NOT count.

#### Scenario: A job put up again
- **WHEN** an employer's board dated a job Nov 12 and later dates the same posting Dec 20
- **THEN** its page says "First listed Nov 12, listed again Dec 20"

#### Scenario: One known date
- **WHEN** a job has had one date only, or its date moved by a few days
- **THEN** its page shows no such note
