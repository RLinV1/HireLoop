## ADDED Requirements

### Requirement: Employers' own job lists for Amazon, ByteDance and Intuit

The `jobs` service SHALL read Amazon's student-program postings and the job lists
of ByteDance and Intuit from those employers' own sites, honouring
robots.txt, and keep early-career postings with the employer's own link.

#### Scenario: An Amazon internship
- **WHEN** a round reads Amazon's student programs and finds an internship
- **THEN** the Jobs page lists it with its `amazon.jobs` link

#### Scenario: A site that refuses automated reads
- **WHEN** a board's robots.txt forbids its list
- **THEN** the board is skipped and no request is made for the list

### Requirement: TikTok and ByteDance postings carry their posting date

A TikTok or ByteDance posting SHALL be dated by the creation time its id holds,
and have no date when that time is before 2015 or in the future. A ByteDance
posting's Job Site SHALL be "company", not "TikTok".

#### Scenario: An old posting
- **WHEN** a board read finds a posting whose id says it was created months ago
- **THEN** it is not listed as a job of the last two weeks

#### Scenario: A posting stored without a date
- **WHEN** the database is migrated
- **THEN** each stored undated TikTok or ByteDance posting takes the date from its id

### Requirement: An empty answer closes nothing, and cards carry real titles

An Amazon or TalentBrew read that names no posting SHALL count as incomplete.
Where a list names a posting only by its URL's slug, the stack SHALL store the
title the posting's page gives, and a later list read SHALL NOT replace it.

#### Scenario: A renamed category
- **WHEN** Amazon's search answers no hits
- **THEN** no posting is closed

#### Scenario: A title from the page
- **WHEN** a kept Intuit posting's page has been read
- **THEN** the Jobs page shows the page's title after later reads too
