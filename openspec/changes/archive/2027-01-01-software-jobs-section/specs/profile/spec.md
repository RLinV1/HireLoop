## REMOVED Requirements

### Requirement: Software Work shows for software roles
**Reason**: The questions have a section of their own.
**Migration**: See "Software Jobs is a section of its own".

## ADDED Requirements

### Requirement: Software Jobs is a section of its own
Application Answers SHALL show a Software Jobs section, apart from the general groups, with a question on experience with the tech stack of the jobs the user applies to and one on enterprise software. It SHALL show only when their Job Preferences hold a software role, they picked a kind of work they want, or they already answered one. Each SHALL stay unanswered until they pick, and None of These Apply SHALL NOT change them.

#### Scenario: A software engineer
- **WHEN** the user's Job Preferences include Software Engineer
- **THEN** Software Jobs shows under the general groups with both questions, neither answered

#### Scenario: A nurse
- **WHEN** the user's only role is Nurse and they picked no kind of work
- **THEN** Software Jobs is not shown
