## ADDED Requirements

### Requirement: Phenom and BrassRing boards are read whole

The scraper SHALL read company job boards on Phenom and BrassRing through their
public lists, honouring robots.txt, and SHALL link each posting to the
employer's own posting.

#### Scenario: A whole read

- **WHEN** a board's list is read to its count
- **THEN** each posting links to the employer's own page for it

#### Scenario: A short read

- **WHEN** the postings read fall short of the list's count
- **THEN** the board counts as unread and none of its postings close

#### Scenario: A posting edited or re-indexed

- **WHEN** a BrassRing posting is updated, or a Phenom site re-stamps its posted date
- **THEN** the scraper keeps the earliest date it knows for the posting
