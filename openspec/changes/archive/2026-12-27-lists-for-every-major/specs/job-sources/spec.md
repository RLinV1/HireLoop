## MODIFIED Requirements

### Requirement: Postings from Simplify's and Jobright's public lists

Each `jobs` round SHALL, after the board cycle and unless `JOBS_LISTS=0`, read
Simplify's and Jobright's public GitHub lists, for every field they cover, and add
each posting from the last two weeks as a job whose `source` names the list. A
posting the list gives no date SHALL be added.

#### Scenario: A posting only a list names
- **WHEN** Simplify's list names an active posting of any category from the last two weeks that no board read found
- **THEN** the Jobs page lists it with Simplify's apply link and `source` `simplify`

#### Scenario: A job outside software
- **WHEN** Jobright's accounting internship list names a job from the last two weeks
- **THEN** the Jobs page lists it as an internship with `source` `jobright`

#### Scenario: A job older than two weeks
- **WHEN** a list names a job first listed more than two weeks ago that is not stored
- **THEN** it is not added

#### Scenario: A stored job grows old
- **WHEN** a stored job passes two weeks and its list still names it
- **THEN** it stays open

#### Scenario: Turned off
- **WHEN** `JOBS_LISTS` is `0`
- **THEN** the round reads no list and adds no list posting

## ADDED Requirements

### Requirement: English postings only

HireLoop SHALL leave out a posting whose title is not in English, from the public lists
and from company job boards.

#### Scenario: A title in another language
- **WHEN** a list or a board names a posting titled "Préposé au service à la clientèle"
- **THEN** it is not added

#### Scenario: An English title with a foreign name
- **WHEN** a board names a posting titled "Brand Manager Intern - Nestlé Waters"
- **THEN** it is kept
