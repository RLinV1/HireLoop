## ADDED Requirements

### Requirement: A SuccessFactors site is read whichever way it draws its list
The scraper SHALL read a SuccessFactors careers site's postings from table rows and from tiles. It SHALL treat a search page that states no count as an empty board only when the page says it has no results.

#### Scenario: A site that draws tiles
- **WHEN** a site's search page shows "Showing 1 to 25 of 28 Jobs" above tiles
- **THEN** all 28 postings are read, across both pages

#### Scenario: A site that lists by script
- **WHEN** a search page states no count and does not say it has no results
- **THEN** the read fails with a reason, and no posting of that board closes

#### Scenario: A tile with no place
- **WHEN** a tile names no place and the posting's own page does
- **THEN** the job takes the place from its own page
