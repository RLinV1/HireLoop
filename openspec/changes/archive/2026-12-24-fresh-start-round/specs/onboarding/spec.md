## ADDED Requirements

### Requirement: An uploaded resume fills empty contact details
After onboarding saves a resume, HireLoop SHALL save its contact email, phone, location and links on the profile where the profile holds none, and show them in the steps that ask. It SHALL NOT replace a value already there. A link behind a word or an icon in the header SHALL be read as if its address were printed.

#### Scenario: A resume with a header
- **WHEN** a new user uploads a resume whose header has a phone, a city, a LinkedIn and a GitHub link
- **THEN** the profile holds all four and the steps show them filled in

#### Scenario: Links behind words
- **WHEN** a PDF or Word resume's header prints "LinkedIn | GitHub" as links
- **THEN** the profile holds both addresses

#### Scenario: A link lower down
- **WHEN** a project below the first heading links to a GitHub repository
- **THEN** it is not taken as the user's GitHub

#### Scenario: A value the user gave
- **WHEN** the profile already has a location
- **THEN** it stays
