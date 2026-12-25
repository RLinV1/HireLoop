## ADDED Requirements

### Requirement: A job's page lists similar jobs
A job's page SHALL end with up to four jobs like it, closest first, picked by
role, title and job type without a model or any AI set up. It SHALL list only
jobs the Jobs page would list, leave out postings with the same company and
title, and show at most two from one company. The section SHALL be hidden when
it has nothing to show, and SHALL NOT delay the rest of the page.

#### Scenario: Words that only say who a job is for
- **WHEN** two titles share only words such as "Intern" or "Summer 2027"
- **THEN** they do not count as alike

#### Scenario: Close jobs
- **WHEN** a visitor opens a job and other listed jobs have a close title, or the same role and a related title
- **THEN** the page lists up to four of them under "Similar Jobs"

#### Scenario: Nothing close
- **WHEN** no listed job is close enough
- **THEN** the page has no "Similar Jobs" section

#### Scenario: No AI set up
- **WHEN** the stack has no embedding model and no language model
- **THEN** the list is the same

#### Scenario: Signed in
- **WHEN** an applicant has saved or applied to a similar job, or hidden its source
- **THEN** it is not in their list, and other visitors still see it
