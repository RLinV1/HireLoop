## ADDED Requirements

### Requirement: Workday skills already in the box are kept and the missing ones added

The extension SHALL, on a Workday skills prompt that already holds pills, add each saved skill that is not among them (names compared ignoring case). It SHALL NOT remove, duplicate or untick a skill, and SHALL NOT stop at the first skill that fails.

#### Scenario: One skill is already there

- **WHEN** the box holds "PostgreSQL" and the applicant saved Python, PostgreSQL and Docker
- **THEN** Python and Docker are added and PostgreSQL stays once

#### Scenario: All skills are there

- **WHEN** every saved skill is already a pill
- **THEN** nothing is searched or changed

### Requirement: A Workday skill is searched and picked from results of its own search

For each skill the extension SHALL clear the box, open the list, type the skill, search with Enter, and wait up to about 6 seconds for results of that search, through a blank or slow list and results left from the last skill. It SHALL stop at once on a clear "no items" answer, and leave the box empty and the list closed.

#### Scenario: Slow list

- **WHEN** the list stays blank for a second, then shows the skill
- **THEN** the skill is picked

#### Scenario: Skill not on the list

- **WHEN** Workday answers "No Items" for a skill
- **THEN** the next skill is searched without waiting 6 seconds

### Requirement: A Workday skill option matches by name

The extension SHALL pick an option whose name is the skill, or the skill followed by one bracketed note ("Python (Programming Language)"). It SHALL NOT pick any other name, such as "JavaScript" for "Java", "C++" for "C" or "Docker Swarm" for "Docker".

#### Scenario: Bracketed note

- **WHEN** the list offers "Docker Swarm" and "Docker (Software)" for "Docker"
- **THEN** "Docker (Software)" is picked

### Requirement: The review names the skills not added

The extension SHALL list the saved skills it did not add to the Workday skills prompt in that field's review note.

#### Scenario: One skill missing

- **WHEN** "Underwater Basket Weaving" is not on Workday's list
- **THEN** the note reads "Not added: Underwater Basket Weaving; add them yourself"
