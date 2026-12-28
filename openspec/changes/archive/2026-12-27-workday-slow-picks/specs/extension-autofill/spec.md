## MODIFIED Requirements

### Requirement: A Workday skill option matches by name

The extension SHALL pick an option whose name is the skill, or the skill followed by one bracketed note ("Python (Programming Language)"), else the same product's other spelling: with "Apache" before it, with ".js" after it, by its bracketed short name, or with other spaces and punctuation. It SHALL NOT pick any other name, such as "JavaScript" for "Java", "C++" for "C" or "Docker Swarm" for "Docker".

#### Scenario: Bracketed note

- **WHEN** the list offers "Docker Swarm" and "Docker (Software)" for "Docker"
- **THEN** "Docker (Software)" is picked

#### Scenario: A fuller name

- **WHEN** the list offers "Cassandra DataStax" and "Apache Cassandra" for "Cassandra"
- **THEN** "Apache Cassandra" is picked

## ADDED Requirements

### Requirement: A Workday pick that shows late is still a pick
The extension SHALL wait up to 4 seconds for a picked school, major or other single answer to show in its box, SHALL NOT search a box that already holds an answer, and SHALL count that answer as filled.

#### Scenario: Workday takes 1.5 seconds to show the school
- **WHEN** the extension picks "Stony Brook University" and Workday shows it 1.5 seconds later
- **THEN** the school is searched once and counts as filled, not as needing the applicant

### Requirement: Workday's Autofill with Resume step gets the resume
The extension SHALL attach the resume to the one upload on Workday's Autofill with Resume step, and SHALL leave Continue to the applicant.

#### Scenario: The upload box only says Drop file here
- **WHEN** the applicant presses Fill on that step
- **THEN** the resume is attached
