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

### Requirement: Two applications to one job become one

When people work with two copies of one job, all SHALL move to the employer's copy,
and a person on both SHALL keep one application. It SHALL keep the further stage,
both copies' notes and events, and what each has alone. Both copies SHALL need a
readable place that agrees and dates within 30 days, and only one posting may fit.
An application being filled SHALL wait, unless the other was already sent.

#### Scenario: Applied to both
- **WHEN** a person applied to Jobright's and Simplify's copy of a job
- **THEN** the Tracker shows one application, with the employer's link

#### Scenario: Both went out with saved answers
- **WHEN** both applications hold the answers they sent
- **THEN** the answers of the kept application stay, and both sent resumes stay

#### Scenario: Two teams
- **WHEN** a person applied to "Software Engineering (Identity & Risk)" and "Software Engineering (Consumer & Marketing)" at one company
- **THEN** both applications stay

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
listing. Another city SHALL be another job. A copy a user saved, applied to,
queued or made a document for SHALL be the one kept. When exactly one other list
or board posting is that job and no user works with it, the user's job SHALL take
its link, keep its id and close the other copy. Otherwise it SHALL NOT close for
another copy.

#### Scenario: One job listed three times
- **WHEN** Jobright lists the same title at one company in one city under three links
- **THEN** the Jobs page shows one job

#### Scenario: The user saved a copy
- **WHEN** a user saved one of three open copies
- **THEN** the saved copy stays open and the other two close

#### Scenario: The employer's board has a job the user saved from a list
- **WHEN** a user saved a Jobright job and Simplify or the company's board lists the same job
- **THEN** the user's saved job opens the employer's link, and the job is listed once

#### Scenario: Two postings fit
- **WHEN** two postings could be the user's saved Jobright job
- **THEN** every copy stays open
