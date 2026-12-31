## ADDED Requirements

### Requirement: A Workday company with a hyphen in its address is read

The scraper SHALL read a Workday board whose host name holds a hyphen by the tenant's own
name, which holds an underscore in its place.

#### Scenario: Sallie Mae's board

- **WHEN** the scraper reads `sallie-mae.wd5/careers`
- **THEN** it asks for the postings of the tenant `sallie_mae`, and the postings' links keep the host `sallie-mae.wd5.myworkdayjobs.com`

### Requirement: A board that moved is replaced only with proof

A row of the board catalog SHALL be replaced by a new address only when the new board is
shown to be that company's and its robots.txt allows it to be read. The old row SHALL be
marked rejected, so that discovery does not propose it again.

#### Scenario: The company moved to a site that asks bots to stay out

- **WHEN** a company's new board is known but its robots.txt disallows it
- **THEN** the new board is not added
