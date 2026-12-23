## ADDED Requirements

### Requirement: A removed board posting closes on unchanged boards too

A board posting that two complete reads in a row did not list SHALL close, whether or
not the board's other postings changed between those reads.

#### Scenario: Removed, then nothing else changes

- **WHEN** a board drops a posting and its next reads list the same remaining postings
- **THEN** the posting closes with reason `gone_from_board`

#### Scenario: Removed posting the title or date rules did not keep

- **WHEN** a board drops a posting it listed but did not keep, and its kept postings stay the same
- **THEN** the posting closes with reason `gone_from_board`

#### Scenario: Moved to a board read once

- **WHEN** a posting leaves one board and another board lists it on that board's first read
- **THEN** it stays open

#### Scenario: Missed by one read

- **WHEN** one read of a board does not list a posting and the next one does
- **THEN** it stays open

#### Scenario: New link under the same id

- **WHEN** a board lists a kept posting under the same id with a new apply link
- **THEN** the read counts as changed and the posting is imported under the new link

#### Scenario: Still listed

- **WHEN** a board lists the same postings read after read
- **THEN** none of them closes
