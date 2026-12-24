## ADDED Requirements

### Requirement: An uploaded resume fills empty contact details
After onboarding saves a resume, HireLoop SHALL save its name, contact email, phone, location and links on the profile where the profile holds none, and show them in the steps that ask. It SHALL NOT replace a value already there.

#### Scenario: A resume with a header
- **WHEN** a new user uploads a resume whose header has a phone, a city, a LinkedIn and a GitHub link
- **THEN** the profile holds all four and the steps show them filled in

#### Scenario: A value the user gave
- **WHEN** the profile already has a location
- **THEN** it stays
