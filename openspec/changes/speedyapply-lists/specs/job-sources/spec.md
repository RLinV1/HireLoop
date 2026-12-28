## MODIFIED Requirements

### Requirement: Postings from Simplify's and Jobright's public lists

Each `jobs` round SHALL, after the board cycle and unless `JOBS_LISTS=0`, read
Simplify's, SpeedyApply's and Jobright's public GitHub lists, for every field they cover, and add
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

#### Scenario: A SpeedyApply posting with pay
- **WHEN** SpeedyApply's list names a posting at $62/hr that nothing else holds
- **THEN** the Jobs page lists it with the employer's link, `source` `speedyapply` and $62 an hour

### Requirement: A board's own posting wins

A list posting SHALL NOT be added when a board-read job has the same link, the
same posting number on the same site, or is open and is the same job by
company, title and place. A job more than one list names SHALL be added once, from
the first of Simplify, SpeedyApply and Jobright that names it.

#### Scenario: Same posting behind another link shape
- **WHEN** Simplify lists `jobs.ashbyhq.com/acme/<id>/application` and a board read found `jobs.ashbyhq.com/acme/<id>`
- **THEN** only the board's job is listed

#### Scenario: A board finds a list posting later
- **WHEN** a board read finds a posting a list added earlier, under another link
- **THEN** the next round closes the list's copy with reason `replaced`

#### Scenario: Two lists name one posting
- **WHEN** Simplify and SpeedyApply both name posting JR123456 on one company's Workday site
- **THEN** only Simplify's is listed

## ADDED Requirements

### Requirement: A list posting gets its description from its own page

After the lists, each round SHALL read the page of up to 300 open list postings from
the last two weeks that have no description, when the link names one posting on a
hiring system the scraper reads. It SHALL honour robots.txt and stop asking a hiring
system that keeps refusing. It SHALL NOT open a Jobright link. The list's title, job
type, level and start term SHALL stay.

#### Scenario: The page can be read
- **WHEN** a list posting on Greenhouse has no description
- **THEN** the round fills in its description and the facts its page states

#### Scenario: The page is refused
- **WHEN** the hiring system refuses the request or robots.txt disallows it
- **THEN** the posting stays listed with the list's facts

### Requirement: A full posting replaces a list's bare copy

A snapshot posting SHALL be added when the only job held for it is a list's posting
with no description, and the lists step SHALL then close the list's copy.

#### Scenario: A home computer read the board
- **WHEN** the snapshot holds a Workday posting that a list added with no description
- **THEN** the full posting is listed and the list's copy closes with reason `replaced`
