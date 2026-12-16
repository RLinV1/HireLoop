## ADDED Requirements

### Requirement: A place is never read as an organization's name
When a reading of a resume gives an entry the same text as its organization
and its location, HireLoop SHALL keep it as the location only.

#### Scenario: A school with its city
- **WHEN** the model reads "North Carolina State University" with "Raleigh, NC" as both organization and location
- **THEN** the school is saved with that name and location and no organization
