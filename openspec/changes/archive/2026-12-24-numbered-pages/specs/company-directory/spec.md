## MODIFIED Requirements

### Requirement: The directory can be searched, sorted and paged
The list SHALL be searchable by part of the name, sortable by openings, name
or newest, and paged. Its page links SHALL be numbered, SHALL always include the
first and last page, and SHALL mark the current one.

#### Scenario: Searching
- **WHEN** someone searches "%"
- **THEN** only names holding a "%" match

#### Scenario: Jumping to the last page
- **WHEN** someone is on page 1 of 35
- **THEN** the links read 1 2 3 4 5 … 35 and pressing 35 opens the last page

#### Scenario: In the middle
- **WHEN** someone is on page 18 of 35
- **THEN** the links read 1 … 16 17 18 19 20 … 35 with 18 marked as the current page

#### Scenario: A page past the end
- **WHEN** someone opens page 99 of 35
- **THEN** page 35 opens
