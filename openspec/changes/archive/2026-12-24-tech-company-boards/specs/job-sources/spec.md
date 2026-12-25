## ADDED Requirements

### Requirement: Employers' own job lists for Amazon, ByteDance, Intuit and CGI

The `jobs` service SHALL read Amazon's student-program postings and the job lists
of ByteDance, Intuit and CGI from those employers' own sites, honouring
robots.txt, and keep early-career postings with the employer's own link.

#### Scenario: An Amazon internship
- **WHEN** a round reads Amazon's student programs and finds an internship
- **THEN** the Jobs page lists it with its `amazon.jobs` link

#### Scenario: A site that refuses automated reads
- **WHEN** a board's robots.txt forbids its list
- **THEN** the board is skipped and no request is made for the list
