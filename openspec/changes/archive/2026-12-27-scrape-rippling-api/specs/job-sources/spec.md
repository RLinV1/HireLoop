## ADDED Requirements

### Requirement: Rippling boards are read from Rippling's open board API

The scraper SHALL read a Rippling company job board and its postings from
`api.rippling.com`, and SHALL NOT request the address on `ats.rippling.com`
that answers behind a bot check. A posting's apply link SHALL stay the careers
page on `ats.rippling.com`. A board SHALL count as read only when every row it
reports was returned on one page.

#### Scenario: A board is read
- **WHEN** a board round reads a Rippling board
- **THEN** its postings are listed with their `ats.rippling.com` apply links

#### Scenario: Not a whole list
- **WHEN** an answer has no list or no count of rows, or fewer rows arrive than the board reports
- **THEN** the board counts as unread and none of its postings close
