## ADDED Requirements

### Requirement: A downloaded letter looks finished
A letter's PDF SHALL have 1 inch margins, and a letter with HireLoop's header SHALL show the applicant's name in bold above the contact line.

#### Scenario: A long letter
- **WHEN** a letter does not fit one page at 1 inch margins
- **THEN** narrower margins are tried before a second page is used

#### Scenario: A letter the applicant pasted
- **WHEN** a letter has no HireLoop header
- **THEN** no line of it is made bold
