## ADDED Requirements

### Requirement: A Jobvite title holds no page markup

The scraper SHALL store a Jobvite posting's title and location as text, without
the HTML around them.

#### Scenario: A list-style board

- **WHEN** a Jobvite board's job link holds separate title and location blocks
- **THEN** the title is the title block's text and the location is the location block's

### Requirement: A Jobvite board is read whole

The scraper SHALL read every posting of a Jobvite board, including those behind a
category's search link, whatever its text, and SHALL treat a read that comes up short as
incomplete.

#### Scenario: A category is cut off

- **WHEN** a board page links a category's search pages
- **THEN** every page of that category's postings is read

#### Scenario: The pages come up short

- **WHEN** the pages hold fewer postings than the count they state
- **THEN** the board's read is incomplete and no posting is closed by it

### Requirement: JazzHR and Jobvite places are read where they are stated

The scraper SHALL read a JazzHR posting's location from its board, and a Jobvite
posting's from its board when the board names one place. A Jobvite board gives
no place for a posting listed as "N Locations"; its places are those its own
page states, read for kept postings only: the first place of its JobPosting
data, else the places its details line separates. A Jobvite page without
JobPosting data SHALL give its description from its HTML.

#### Scenario: A Jobvite page without structured data

- **WHEN** a kept Jobvite posting's page has no JobPosting data
- **THEN** its description and the places on its details line are read from the page
