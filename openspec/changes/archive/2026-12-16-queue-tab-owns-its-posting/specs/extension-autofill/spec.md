## ADDED Requirements

### Requirement: A queue tab speaks only for its own job posting

A queue tab SHALL speak for its job only on that job's own pages: a site the queue let it fill and, on a hiring system whose address names the job posting, the same posting. On any other page the extension SHALL treat the tab as one outside the queue. The page at the time of the Submit press decides which job the submit finishes.

#### Scenario: The tab moves to another job posting

- **WHEN** the applicant moves a queue tab to another job posting on the same hiring system and fills a form there
- **THEN** that page is not filled for the queue, its fill counts are not credited to the queued job, and the queued job's drafts and saved answers are not used

#### Scenario: A submit on another job posting

- **WHEN** the applicant presses Submit on another job posting in a queue tab and the page confirms it
- **THEN** the queued job is not finished as submitted, and the application is tracked by its own link

#### Scenario: A thank-you page on another site

- **WHEN** the applicant presses Submit on the queued job's form and the confirmation loads on another site
- **THEN** the queued job is finished as submitted

#### Scenario: A different page of the same posting

- **WHEN** a queue tab moves from the job's form to that posting's confirmation page, or the same posting under another address of its hiring system
- **THEN** the tab still speaks for the queued job
