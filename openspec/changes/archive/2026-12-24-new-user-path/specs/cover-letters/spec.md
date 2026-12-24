## ADDED Requirements

### Requirement: A letter prints the contact email
A cover letter's contact line SHALL show the profile's contact email, and the sign-in email only when the profile has none.

#### Scenario: The resume holds another email
- **WHEN** an uploaded resume filled the contact email and the user writes a cover letter
- **THEN** the letter shows that email, not the sign-in one
