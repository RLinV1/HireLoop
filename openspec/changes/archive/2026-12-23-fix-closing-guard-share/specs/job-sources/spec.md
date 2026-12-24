## ADDED Requirements

### Requirement: Only a mass closure is refused
A round SHALL refuse to close removed board postings only when they are more than half of the open scraped postings and there are more than 20 of those. Any smaller share SHALL close.

#### Scenario: A few postings are gone
- **WHEN** two complete reads in a row did not list 3 of 30 open postings
- **THEN** those 3 close and the other 27 stay open

#### Scenario: Most postings are gone
- **WHEN** two complete reads in a row did not list 25 of 30 open postings
- **THEN** none of them closes
