## ADDED Requirements

### Requirement: A company and a role on one line are told apart
When an imported job's title holds the company and the role joined by a comma, dash or bar, and exactly one side names a role, the import SHALL save them apart. A saved entry with no company SHALL be split the same way on forms and SHALL NOT be changed.

#### Scenario: A dash between them
- **WHEN** a job's title is "IntelHawk - Software Developer" and it has no company
- **THEN** a form gets the title "Software Developer" and the company "IntelHawk"
