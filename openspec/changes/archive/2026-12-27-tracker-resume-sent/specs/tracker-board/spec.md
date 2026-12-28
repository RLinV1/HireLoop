## ADDED Requirements

### Requirement: The resume sent can be selected later
For a job applied to, the Tracker SHALL let the user select the resume they sent, or change the one recorded, from the resumes they have or a new upload. The stage and the applied date SHALL NOT change. Nothing SHALL be picked at first when no resume is recorded.

#### Scenario: No resume recorded
- **WHEN** an application in Applied has no resume recorded and the user selects one and saves
- **THEN** the application names that resume, and its stage and applied date stay

#### Scenario: The wrong resume
- **WHEN** the user presses Change Resume on the application's page and saves another resume
- **THEN** the page shows the new one, dated the day they applied

#### Scenario: A job not applied to
- **WHEN** a job is In Progress
- **THEN** no resume can be selected for it

### Requirement: An application links back to its site
The Tracker's list, its cards and the page of a job applied to SHALL link to the job's application site in a new tab, for an http or https address only. A closed posting SHALL keep its link.

#### Scenario: Open the application again
- **WHEN** the user presses Open on an application
- **THEN** the job's application site opens in a new tab
