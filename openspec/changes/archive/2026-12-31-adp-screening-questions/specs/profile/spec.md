## ADDED Requirements

### Requirement: Availability asks about hours and the current employer
Application Answers > Availability SHALL ask whether the user can work weekends, weeknights and overtime, and whether a company may contact their current employer. Each SHALL stay unanswered until the user picks, and None of These Apply SHALL NOT change them.

#### Scenario: A new user
- **WHEN** a user has not answered the weekend question
- **THEN** neither Yes nor No is selected, and no form is filled with a guess
