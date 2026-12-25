## ADDED Requirements

### Requirement: The daily digest follows the job preferences
The daily digest, in the bell and by email, SHALL list only jobs the user's saved Job Preferences keep, by the Jobs page's own filter rules. When none fit, no digest SHALL be sent that day.

#### Scenario: Full-time only
- **WHEN** the user's preferences hold only Full-Time
- **THEN** the digest lists no internship

#### Scenario: Nothing fits
- **WHEN** no match fits the user's preferences
- **THEN** no notification and no email is sent
