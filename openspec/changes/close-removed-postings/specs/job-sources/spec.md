## ADDED Requirements

### Requirement: A removed board posting closes on unchanged boards too

A board posting that two complete reads in a row did not list SHALL close, whether or
not the board's other postings changed between those reads.

#### Scenario: Removed, then nothing else changes

- **WHEN** a board drops a posting and its next reads list the same remaining postings
- **THEN** the posting closes with reason `gone_from_board`

#### Scenario: Still listed

- **WHEN** a board lists the same postings read after read
- **THEN** none of them closes
