## ADDED Requirements

### Requirement: A posting has a job type before its page is read
A board posting whose title names an internship SHALL be stored with the job type internship and the level student, whatever hours its page states. Any other board posting whose type is not stated SHALL be stored as full-time and new grad. An import with no description SHALL NOT replace a stored type with that fallback.

#### Scenario: An internship whose page is not read yet
- **WHEN** a board lists "Software Engineer Intern" with no description
- **THEN** the Jobs page shows it under the Internship filter at once

#### Scenario: An internship that states full-time hours
- **WHEN** the page of "Software Engineer Intern" says the job is full-time
- **THEN** its job type is internship

#### Scenario: A part-time job is listed again
- **WHEN** a page said a posting is part-time and its board, which states no type, is imported again
- **THEN** the posting stays part-time

#### Scenario: Postings stored before
- **WHEN** an existing install upgrades
- **THEN** its open board postings get the type this rule gives them
