## ADDED Requirements

### Requirement: A saved "how did you hear" answer fills that question

The applicant SHALL be able to save how they heard about jobs in Application Info, and the extension SHALL use that answer for "How did you hear about us?" questions.

#### Scenario: Answer saved

- **WHEN** the applicant saved "LinkedIn" as how they heard about jobs
- **THEN** the extension's facts hold "LinkedIn" for that question and the fill engine tries "LinkedIn" first

#### Scenario: No answer saved

- **WHEN** the applicant saved no answer
- **THEN** the fill engine keeps its default picks ("HireLoop", then "LinkedIn")
