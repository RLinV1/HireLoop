## ADDED Requirements

### Requirement: An unread board says why

The scraper SHALL report a board whose site cannot be reached as "unreachable" and one whose robots.txt forbids the read as "robots.txt". Neither SHALL be read.

#### Scenario: A hiring system is offline

- **WHEN** an iCIMS board's host has no address
- **THEN** the board is reported as "unreachable", not as forbidden by robots.txt

#### Scenario: The site says no

- **WHEN** a careers site's robots.txt disallows its list
- **THEN** the board is reported as "robots.txt"

### Requirement: A refused robots.txt gives no permission

A robots.txt answered with 429 SHALL NOT count as having no rules. Workday's SHALL be asked for again as any refused Workday request is, and a board whose robots.txt stays refused SHALL be left for a later try with no failure recorded.

#### Scenario: Refused, then answered

- **WHEN** Workday refuses a site's robots.txt twice and then gives one that disallows the site
- **THEN** the board is not read

#### Scenario: Refused every time

- **WHEN** Workday refuses a site's robots.txt six times
- **THEN** the board is left for a later try

### Requirement: A Workday list close to its count is whole

A Workday read that reaches the end of the list SHALL count as whole when its distinct postings are within 1 in 500 of the count Workday gave, and SHALL count as no read otherwise.

#### Scenario: Two short of two thousand

- **WHEN** a board counts 2,074 postings and lists 2,072
- **THEN** the board is read

#### Scenario: A small board that does not add up

- **WHEN** a board counts 4 postings and lists 3
- **THEN** it counts as no read

### Requirement: Admins see why boards are not read

Scrape Health SHALL count a hiring system's board as read only when it was read at least once and its newest answer is neither "no such board" nor a robots.txt that forbids the read. It SHALL show how many of the other boards each cause accounts for.

#### Scenario: A board that is gone

- **WHEN** a board's newest answer is "no such board"
- **THEN** it is not counted as read and shows as gone

#### Scenario: A read board that fails once

- **WHEN** a board was read before and its newest read timed out
- **THEN** it still counts as read
