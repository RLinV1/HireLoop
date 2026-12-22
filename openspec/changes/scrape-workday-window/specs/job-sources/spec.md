## ADDED Requirements

### Requirement: A Workday board is read through the two-week window

The scraper SHALL page a Workday company job board only as far as the two-week window,
and a posting older than the window SHALL NOT be closed as gone from its board.

#### Scenario: A long board

- **WHEN** a page after the first holds only postings older than 15 days
- **THEN** the read ends there and counts as complete

#### Scenario: A posting ages out

- **WHEN** a Workday posting older than the window is no longer returned by a read
- **THEN** it is left off the Jobs page as any aged-out posting is

### Requirement: Workday refusals are waited out briefly

The scraper SHALL ask a refused Workday request at most three more times, and SHALL
stop asking Workday for the run after 25 refusals with no answer between them.

#### Scenario: A random refusal

- **WHEN** Workday answers 429 once and then answers
- **THEN** the board is read

#### Scenario: A site that blocks us

- **WHEN** 25 requests in a row are refused
- **THEN** the boards not yet read are left for a later run and record no failure
