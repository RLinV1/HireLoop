## ADDED Requirements

### Requirement: Copies of one employer posting are one job

When a company's boards were all read, every stored job that names one posting on
them, by posting number, link or the Jobright match, SHALL become one job,
whatever its title. Jobs that name two postings SHALL never be joined.

#### Scenario: A list left words out of the title
- **WHEN** a person's submit is on Simplify's "Software Engineer" and their In Progress application is on Jobright's "Software Engineer - December 2026 Graduates", and both are one posting on the company's board
- **THEN** the Tracker shows one Applied application, with the employer's link and title

#### Scenario: Two jobs at one company
- **WHEN** the board lists "Software Engineer - December 2026 Graduates" and "Software Engineer" as two postings
- **THEN** applying to one never marks the other

### Requirement: A merged copy keeps what people did with it

The board's own job SHALL be kept, else one a user works with. Each copy a user
works with or added by hand, and each Jobright copy, SHALL be merged into it with
its applications and documents, and an admin SHALL be able to restore it. A copy
someone started filling within the last hour SHALL wait, and a pair an admin kept
apart SHALL stay apart.

#### Scenario: A job added by hand
- **WHEN** a person added the job from the employer's form and also has Jobright's copy
- **THEN** one application stays on one job

#### Scenario: Still being filled
- **WHEN** a copy's application was started within the last hour
- **THEN** it stays until a later round

#### Scenario: An admin closed the posting
- **WHEN** an admin closed a copy that holds the posting
- **THEN** no other copy takes its link

### Requirement: A list job takes the employer's title

A kept list job whose title names the job differently from the posting's SHALL
take the posting's link, form link, title and date and become a board job,
keeping its id. An internship SHALL keep its title when the posting's does not
say intern or co-op.

#### Scenario: A shortened title
- **WHEN** Simplify lists "Software Engineer" for a posting titled "Software Engineer - December 2026 Graduates"
- **THEN** the same job shows the full title and closes when the board drops it

#### Scenario: A title that says as much
- **WHEN** Simplify lists "Software Engineer, New Grad" for a posting titled "Software Engineer"
- **THEN** the job keeps its title

## MODIFIED Requirements

### Requirement: A Jobright job links to the employer when its board lists it

When every board of the company was read this round, and exactly one posting on
them has the same title, level and term as a Jobright job in the same place, the
job SHALL take that posting's link, title and date and become a board job,
keeping its id. Where another copy of that posting is stored, the two SHALL
become one job. The match SHALL include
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

#### Scenario: Two names for one company
- **WHEN** Jobright names a company differently from HireLoop's catalog, and the name and website are a known pair or the names differ only in spaces or punctuation
- **THEN** its Jobright jobs are matched to that company's boards
