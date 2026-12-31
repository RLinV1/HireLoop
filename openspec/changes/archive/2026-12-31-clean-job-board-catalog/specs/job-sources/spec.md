## ADDED Requirements

### Requirement: Companies that share a name match only their own boards

A Jobright job SHALL be matched only to its own company's boards when another
company in the catalog has the same name, or one that differs only in a word like
"Group" or "Corp". The job's company name or website SHALL decide which company it is.

#### Scenario: Names that differ in one legal word
- **WHEN** Jobright lists a job at Brunswick Corporation, and the catalog holds boards of Brunswick and of Brunswick Group
- **THEN** the job can take a link only from Brunswick's board

#### Scenario: The same name with two websites
- **WHEN** Jobright lists a job at "RoadRunner" with the website roadrunnerwm.com
- **THEN** the job can take a link only from RoadRunner Recycling's board

### Requirement: The catalog decides which boards are read

A round SHALL read only boards the catalog names. A board the catalog dropped
SHALL NOT be read again, and SHALL NOT hold back employer links for its company's other boards.

#### Scenario: A board leaves the catalog
- **WHEN** a stack has stored a board and an update drops it from the catalog
- **THEN** the next round does not read it

#### Scenario: A company name is corrected
- **WHEN** an update corrects a board's company name and the board's list has not changed
- **THEN** the board's jobs show the corrected name after its next read
