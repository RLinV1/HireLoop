## MODIFIED Requirements

### Requirement: A board's own posting wins

A list posting SHALL NOT be added when a board-read job has the same link, the
same posting number on the same site, or is open and is the same job by
company, title and place. A Jobright posting SHALL NOT be added when Simplify
lists the same job.

#### Scenario: Same posting behind another link shape
- **WHEN** Simplify lists `jobs.ashbyhq.com/acme/<id>/application` and a board read found `jobs.ashbyhq.com/acme/<id>`
- **THEN** only the board's job is listed

#### Scenario: A board finds a list posting later
- **WHEN** a board read finds a posting a list added earlier, under another link
- **THEN** the next round closes the list's copy with reason `replaced`

## ADDED Requirements

### Requirement: A Jobright job links to the employer when its board lists it

When every board of the company was read this round, and exactly one posting on
them has the same title, level and term as a Jobright job in the same place, the
job SHALL take that posting's link, title and date and become a board job,
keeping its id. The match SHALL include
postings the early-career filter drops. In any other case the jobright.ai link
SHALL stay. HireLoop SHALL NOT request a jobright.ai page.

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

### Requirement: Two postings are one job by title, place and number

Titles SHALL be compared as words without season, year, work style and new-grad
synonyms, and any other differing word SHALL make two jobs. Two stated places
that cannot be one SHALL make two jobs. Two different posting numbers on the
same site SHALL make two jobs, whatever their titles.

#### Scenario: The same job under a slightly different title
- **WHEN** Jobright lists "Software Engineer New Grad (Onsite)" and Simplify lists "Software Engineer New Grad" at the same company and place
- **THEN** only Simplify's job is listed

#### Scenario: A word that names another job
- **WHEN** Jobright lists "Software Engineer (Starship)" and a board lists "Software Engineer (Starshield)"
- **THEN** they are two jobs

#### Scenario: Two numbers on one site
- **WHEN** Simplify links "Research Intern" and a board links "Summer Research Intern" at one company, on the same site under two posting numbers
- **THEN** both are listed

#### Scenario: The same title in another city
- **WHEN** Jobright lists a job in Plano, TX and Simplify lists the same title at the same company in Austin, TX
- **THEN** both are listed

### Requirement: An employer link needs a certain match

For a Jobright job to take a board posting's link, the place SHALL be readable on
both sides, or both remote; a job that says only "Remote" is a US one, so it
SHALL NOT match a posting that is remote abroad. A posting put up after Jobright first had the job
SHALL NOT match. Where a board is read only through the two-week window
(Workday), a job first added more than 11 days ago or a posting with no date SHALL
NOT match.

#### Scenario: A place that cannot be read
- **WHEN** the one posting with that title names its place "Marymount Hospital"
- **THEN** the job keeps its jobright.ai link

#### Scenario: Older than a Workday read reaches
- **WHEN** a Jobright job was first added 20 days ago and its company's Workday board shows one newer posting with that title and city
- **THEN** the job keeps its jobright.ai link

### Requirement: Jobright jobs show their true date

A Jobright job SHALL be dated by the time its id holds when that is earlier than
the day Jobright lists. A time before 2023 or in the future SHALL be ignored.

#### Scenario: An old job listed again
- **WHEN** Jobright lists a job as posted today and its id is from June 2025
- **THEN** the job is dated June 2025 and is not on the two-week Jobs page

### Requirement: Jobright's copies of one job are one job

Jobright postings of one company with the same title, level, term and place that
no board or Simplify posting matches SHALL become one job, dated by its first
listing. The same title in another city SHALL be another job. A copy a user
saved, applied to, queued or made a document for SHALL be the one kept, and
SHALL NOT close for another copy.

#### Scenario: One job listed three times
- **WHEN** Jobright lists the same title at one company in one city under three links
- **THEN** the Jobs page shows one job

#### Scenario: The user saved a copy
- **WHEN** a user saved one of three open copies
- **THEN** the saved copy stays open and the other two close
