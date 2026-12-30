## MODIFIED Requirements

### Requirement: A Jobright job links to the employer when its board lists it

When every board of the company was read this round, and exactly one posting on
them has the same title, level and term as a Jobright job in the same place, the
job SHALL take that posting's link, title and date and become a board job,
keeping its id. The match SHALL include
postings the early-career filter drops. In any other case the jobright.ai link
SHALL stay. HireLoop SHALL NOT request a jobright.ai page. A job already stored
SHALL take the link as soon as its company's boards are read and stored, without
waiting for the round to end.

#### Scenario: The board lists the job
- **WHEN** a board read finds one posting with the title and city of an open Jobright job
- **THEN** the same job, saved or applied to as before, links to the employer's posting, shows the board's date and closes when the board drops it

#### Scenario: Two postings fit
- **WHEN** the board lists two postings with that title in that city
- **THEN** the job keeps its jobright.ai link

#### Scenario: A board was not read
- **WHEN** a company has two boards and only one was read this round
- **THEN** its Jobright jobs keep their jobright.ai links until both are read in one round

#### Scenario: The board closed it
- **WHEN** a job's board no longer lists it and Jobright still does
- **THEN** the job stays closed

#### Scenario: Two names for one company
- **WHEN** Jobright names a company differently from HireLoop's catalog, and the name and website are a known pair or the names differ only in spaces or punctuation
- **THEN** its Jobright jobs are matched to that company's boards

#### Scenario: The round stops early
- **WHEN** a company's boards were all read and stored, and an update of the site stops the round after that
- **THEN** that company's jobs already link to the employer and keep those links
