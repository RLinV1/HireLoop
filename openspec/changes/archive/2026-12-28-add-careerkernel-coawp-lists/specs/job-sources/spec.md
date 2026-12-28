## ADDED Requirements

### Requirement: A list's job states only a level its words state

A full-time job from CareerKernel's list SHALL be marked `new_grad` or `experienced` from its title, or, when the title states no level, from its description: one year of experience or less is new grad, two or more is experienced. A job whose title and description state no level SHALL have none, and SHALL appear under neither Experience Level option.

#### Scenario: A senior job
- **WHEN** CareerKernel's full-time list names "Registered Nurse 2" or "Senior Analyst"
- **THEN** the job is marked experienced

#### Scenario: A graduate job
- **WHEN** CareerKernel's full-time list names "Process Engineer - Graduate Program"
- **THEN** the job is marked new grad

#### Scenario: Only the description states it
- **WHEN** the title is "Data Analyst" and its description asks for 5 years of experience
- **THEN** the job is marked experienced once its page is read

#### Scenario: Nothing states it
- **WHEN** neither the title nor the description states a level
- **THEN** the job has no level

### Requirement: A job CareerKernel drops for its age stays open

CareerKernel's lists hold 14 days of jobs. A job they stop naming SHALL close as gone only when it was posted fewer than 11 days ago or more than 120 days ago.

#### Scenario: Two weeks pass
- **WHEN** CareerKernel stops naming a job posted 14 days ago
- **THEN** the job stays open

#### Scenario: Taken down early
- **WHEN** CareerKernel stops naming a job posted 3 days ago
- **THEN** the job closes

### Requirement: Lists that ask for credit get it

The page of a job from CareerKernel's or coawp's list SHALL link to that list's website and to its CC BY 4.0 license.

#### Scenario: A CareerKernel job
- **WHEN** a person opens a job whose `source` is `careerkernel`
- **THEN** the page names CareerKernel with a link to careerkernel.io and a link to the license

## MODIFIED Requirements

### Requirement: Postings from Simplify's and Jobright's public lists

Each `jobs` round SHALL, after the board cycle and unless `JOBS_LISTS=0`, read
Simplify's, SpeedyApply's, coawp's, CareerKernel's and Jobright's public GitHub lists, for every field they cover, and add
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
the first of Simplify, SpeedyApply, coawp, CareerKernel and Jobright that names it. A job
stating no level, or an experienced one, SHALL NOT be taken as the same job as one whose
title says new grad.

#### Scenario: Same posting behind another link shape
- **WHEN** Simplify lists `jobs.ashbyhq.com/acme/<id>/application` and a board read found `jobs.ashbyhq.com/acme/<id>`
- **THEN** only the board's job is listed

#### Scenario: A board finds a list posting later
- **WHEN** a board read finds a posting a list added earlier, under another link
- **THEN** the next round closes the list's copy with reason `replaced`

#### Scenario: Two lists name one posting
- **WHEN** Simplify and SpeedyApply both name posting JR123456 on one company's Workday site
- **THEN** only Simplify's is listed

#### Scenario: The same title with and without a level
- **WHEN** Simplify lists "Data Analyst, New Grad" and CareerKernel lists "Data Analyst", stating no level, at one company and place
- **THEN** both are listed
