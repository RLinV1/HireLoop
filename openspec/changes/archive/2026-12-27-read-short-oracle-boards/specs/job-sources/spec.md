## ADDED Requirements

### Requirement: An Oracle board a few postings short of its count is whole

The scraper SHALL count an Oracle board as read when it lists up to 3 postings
fewer than its count and that is 2% or less of the count. It SHALL also allow
one posting short, or one in 500. A larger shortfall SHALL count as unread.

#### Scenario: Two counted postings are never listed
- **WHEN** a board counts 110 postings and lists 108
- **THEN** the board is read and its postings are kept

#### Scenario: Too many are missing
- **WHEN** a board counts 110 postings and lists 106
- **THEN** the board counts as unread and none of its postings close
