## ADDED Requirements

### Requirement: A Jobvite title holds no page markup

The scraper SHALL store a Jobvite posting's title and location as text, without
the HTML around them.

#### Scenario: A list-style board

- **WHEN** a Jobvite board's job link holds separate title and location blocks
- **THEN** the title is the title block's text and the location is the location block's

### Requirement: A Jobvite board is read whole

The scraper SHALL read every posting of a Jobvite board, including those behind a
category's "Show More" link, and SHALL treat a read that comes up short as
incomplete.

#### Scenario: A category is cut off

- **WHEN** a board page shows "Show More" under a category
- **THEN** every page of that category's postings is read

#### Scenario: The pages come up short

- **WHEN** the pages hold fewer postings than the count they state
- **THEN** the board's read is incomplete and no posting is closed by it

### Requirement: JazzHR and Jobvite postings keep their places

The scraper SHALL read a JazzHR posting's location from its board, and a Jobvite
posting's description and places from its page when the page has no structured
data.

#### Scenario: A Jobvite page without structured data

- **WHEN** a kept Jobvite posting's page has no JobPosting data
- **THEN** its description and places are read from the page
