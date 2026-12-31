## ADDED Requirements

### Requirement: A posting number is the hiring system's own

The posting number in a link SHALL be read where that hiring system puts it, never
from a company's id, a street address or a title. A link that names only the
company SHALL have no number, and its title, company and place SHALL decide. One
list's own repeats of a job SHALL be one job.

#### Scenario: Two jobs of one ADP company
- **WHEN** two links share ADP's `cid` and name two `jobId`s
- **THEN** both jobs are listed

#### Scenario: One Workday posting listed twice
- **WHEN** two links on one company's Workday site end in `_R-125692` and `_R-125692-1`
- **THEN** one job is listed

## MODIFIED Requirements

### Requirement: Two postings are one job by title, place and number

Titles SHALL be compared as words without season, year, length, work style and new-grad
synonyms, and without the posting's own place at the end, and any other differing
word SHALL make two jobs. Two stated lengths that differ SHALL make two jobs. Two stated places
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

#### Scenario: The city in the title
- **WHEN** Jobright lists "2027 New Grad / AI Software Engineer (NY)" in New York and Simplify lists "AI Software Engineer New Grad" at the same company in New York
- **THEN** only Simplify's job is listed

#### Scenario: Two lengths
- **WHEN** one company lists "Business Analyst Intern - 4 Months" and "Business Analyst Intern - 8 Months"
- **THEN** they are two jobs

### Requirement: Jobright's copies of one job are one job

Jobright postings of one company with the same title, level, term and place that
no board or Simplify posting matches SHALL become one job, dated by its first
listing. The same title in another city SHALL be another job. A copy a user
saved, applied to, queued or made a document for SHALL be the one kept. When
exactly one posting on another list or a board is that job, and no user works with
it, the user's job SHALL take its link and keep its id, and the other copy SHALL
close. Otherwise the user's job SHALL NOT close for another copy.

#### Scenario: One job listed three times
- **WHEN** Jobright lists the same title at one company in one city under three links
- **THEN** the Jobs page shows one job

#### Scenario: The user saved a copy
- **WHEN** a user saved one of three open copies
- **THEN** the saved copy stays open and the other two close

#### Scenario: The employer's board has a job the user saved from a list
- **WHEN** a user saved a Jobright job and Simplify or the company's board lists the same job
- **THEN** the user's saved job opens the employer's link, and the job is listed once

#### Scenario: The user saved both copies
- **WHEN** a user saved both Jobright's and Simplify's copy of a job
- **THEN** both stay open
