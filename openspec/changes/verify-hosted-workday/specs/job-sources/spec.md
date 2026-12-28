## ADDED Requirements

### Requirement: Hosted Workday reads can be verified without publishing

A Workday probe SHALL use the normal provider readers and SHALL finish without publishing a snapshot or updating the jobs database. The optional sitemap mode SHALL check employer robots rules and confirm the title and date on the public job page. An omitted sitemap link SHALL provide no evidence for closing its job.

#### Scenario: A Workday probe finds recent jobs

- **WHEN** a probe reads public Workday postings within the Jobs page's date window
- **THEN** it reports the number of confirmed recent jobs while leaving published job data untouched

#### Scenario: A sitemap omits a known posting

- **WHEN** the sitemap omits a job listed by an earlier read
- **THEN** that sample does not advance the board's closure history
