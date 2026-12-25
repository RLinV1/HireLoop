## ADDED Requirements

### Requirement: A job's page lists similar jobs
A job's page SHALL end with up to four jobs whose stored posting vector is
close to that job's (cosine similarity of 0.75 or more), nearest first, without
calling a model. It SHALL list only jobs the Jobs page would list, leave out
the job itself and postings with the same company and title, and show at most
two from one company. The section SHALL be hidden when there is nothing to
show or the list cannot be loaded, and SHALL NOT delay the rest of the page.

#### Scenario: Close jobs
- **WHEN** a visitor opens a job with a vector and other listed jobs are close
- **THEN** the page lists up to four of them under "Similar Jobs"

#### Scenario: Nothing close
- **WHEN** the job has no vector, or no listed job is close enough
- **THEN** the page has no "Similar Jobs" section

#### Scenario: Signed in
- **WHEN** an applicant has saved or applied to a similar job, or hidden its source
- **THEN** it is not in their list, and other visitors still see it
