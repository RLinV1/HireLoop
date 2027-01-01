## ADDED Requirements

### Requirement: Level-one and graduates titles are entry level
The scraper SHALL keep a posting whose title says "graduates" as new grad. It SHALL keep a level-one title ("Software Engineer I", "Software Engineer 1") as new grad unless its description asks for more than one year of experience. A senior or manager title SHALL still be left out.

#### Scenario: A graduates title
- **WHEN** a board lists "Software Engineer - December 2026 Graduates"
- **THEN** the job is kept as new grad

#### Scenario: A level-one title that asks for years
- **WHEN** a board lists "Software Engineer I" and its description asks for 3 or more years
- **THEN** the job is not kept
