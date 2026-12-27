## ADDED Requirements

### Requirement: US jobs only

HireLoop SHALL leave out a posting whose every place is outside the US, from the public lists, the company job boards and the snapshot, and SHALL close stored ones in the next round. A posting with a US place, or with no place it can read, SHALL stay. A posting a user saved, applied to or made a document for SHALL stay open, and a posting a user added by link SHALL NOT be touched.

#### Scenario: A job abroad
- **WHEN** a board lists a job in "Toronto, ON, Canada"
- **THEN** it is not on the Jobs page

#### Scenario: A job in several countries
- **WHEN** a job's location is "London; New York, NY"
- **THEN** it is on the Jobs page

#### Scenario: A remote job that names no country
- **WHEN** a job's location is "Remote"
- **THEN** it is on the Jobs page

#### Scenario: A stored job abroad that a user saved
- **WHEN** a round runs after a user saved a job in "London, UK"
- **THEN** the job stays open

### Requirement: A state code is never read as a city

A two-letter US state code after a town SHALL place the town in that state, and a location that names the US SHALL NOT be read as a foreign region of the same name.

#### Scenario: A code that is also a city's name
- **WHEN** a posting's location is "Mechanicsburg, PA, United States"
- **THEN** it is filed under Pennsylvania

#### Scenario: A town named like a foreign region
- **WHEN** a posting's location is "Cairo, GA, United States"
- **THEN** it is filed under Georgia
