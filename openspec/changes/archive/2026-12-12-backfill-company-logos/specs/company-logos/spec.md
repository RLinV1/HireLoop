## ADDED Requirements

### Requirement: Jobs the cycle didn't read get logos too

Each `jobs` round SHALL, unless `COMPANY_LOGOS=0`, give every open scraped job with no logo and no company domain the logo of the board that lists it or that its apply link names, else the domain of the employer's own site its link is on, else the logo of another job of the same company.

#### Scenario: A list job on a hiring system

- **WHEN** Simplify lists a job at `jobs.ashbyhq.com/acme/...` and Acme's Ashby board shows an uploaded logo
- **THEN** after the round the job has that logo and Acme's domain

#### Scenario: A job on the employer's own site

- **WHEN** a job's apply link is `careers.globex.com/jobs/1` and no board names it
- **THEN** the job gets the company domain `globex.com`, and other Globex jobs with nothing get the same

### Requirement: An import keeps a stored logo

An import SHALL NOT replace a job's stored logo or company domain with an empty one.

#### Scenario: A list re-imports its job

- **WHEN** a job has a logo and the next round's list import names none
- **THEN** the job keeps its logo
