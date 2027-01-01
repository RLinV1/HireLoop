## ADDED Requirements

### Requirement: Admins can close a job for everyone
An admin SHALL be able to close jobs from a job's page, from picked Tracker rows and from a report, after confirming on the first two. A closed job SHALL leave the Jobs page, its trackers SHALL keep their applications, and its open reports other than duplicate ones SHALL be settled. No later scrape or list read SHALL open it. The message SHALL offer Undo. The API SHALL refuse anyone who is not an admin.

#### Scenario: A list still names the job
- **WHEN** an admin closes a job and the next round reads a list that names it
- **THEN** the job stays closed

#### Scenario: The admin changes their mind
- **WHEN** an admin presses Undo
- **THEN** the job is open again

### Requirement: A Tracker row can be reported
With one row picked in the Tracker, a person SHALL get Report Job, with the same reasons as on the job's page.

#### Scenario: The job has closed
- **WHEN** a person picks one row, presses Report Job, picks No Longer Open and sends it
- **THEN** admins see the report and the application stays
