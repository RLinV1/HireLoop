## ADDED Requirements

### Requirement: The import counts one connection in the singular

The LinkedIn connections card SHALL say "1 connection" for an import of one person, and the count with "connections" for any other number.

#### Scenario: A file with one connection

- **WHEN** an applicant imports a Connections.csv that lists one person
- **THEN** the card says "Imported 1 connection." and "1 connection, imported" with the day
