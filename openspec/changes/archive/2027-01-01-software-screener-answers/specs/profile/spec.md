## ADDED Requirements

### Requirement: Software Work shows for software roles

Application Answers SHALL show Software Work, with a question on experience with the tech stack of the jobs the user applies to and one on enterprise software, when their Job Preferences hold a software role, they picked a kind of work they want, or they already answered one. Each SHALL stay unanswered until they pick, and None of These Apply SHALL NOT change them.

#### Scenario: A software engineer

- **WHEN** the user's Job Preferences include Software Engineer
- **THEN** Software Work is in the list of groups, with neither answer picked

#### Scenario: A nurse

- **WHEN** the user's only role is Nurse and they picked no kind of work
- **THEN** Software Work is not shown
