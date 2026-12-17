## MODIFIED Requirements

### Requirement: A major is answered by its own name first

On Workday, the extension SHALL answer a Computer Science major (also "Computer Science (BS)", "B.S. Computer Science", "CS") with "Computer and Information Science", then "Computer and Information Sciences", then "Computer Science", each only as an exact option name, then a close match. Other forms try the saved name first.

#### Scenario: Computer Science

- **WHEN** a Workday list has "Computer Science" and "Computer and Information Science" and the saved major is Computer Science
- **THEN** the extension picks "Computer and Information Science"

#### Scenario: Computer Science without either

- **WHEN** a Workday list has "Applied Computer Science" and "Computer Science" and the saved major is Computer Science
- **THEN** the extension picks "Computer Science"

#### Scenario: Another form

- **WHEN** a form outside Workday has "Computer Science" and "Computer and Information Science" and the saved major is Computer Science
- **THEN** the extension picks "Computer Science"
