## ADDED Requirements

### Requirement: A small round runs every hour between full rounds

Unless `JOBS_HOURLY=0`, the `jobs` service SHALL run a small round every hour
while the next full round is more than an hour away. It SHALL read the public
lists first (unless `JOBS_LISTS=0`), then only the company boards with a kept
posting dated, or with no date first imported, in the last three days. It SHALL
read hiring systems with a cap on their reading time last, and Workday after
them. It SHALL leave out boards resting after failures. Full rounds SHALL stay
`JOBS_REFRESH_HOURS` apart.

#### Scenario: A busy board gets a new job
- **WHEN** a board with a kept posting from yesterday lists a new one an hour after a full round
- **THEN** the small round adds it to the Jobs page

#### Scenario: A quiet board
- **WHEN** a board's newest kept posting is a week old
- **THEN** the small round does not read it

#### Scenario: Slow hiring systems wait
- **WHEN** Greenhouse, Oracle and Workday boards are all due in a small round
- **THEN** the Greenhouse boards are read first and the Workday boards last

#### Scenario: Turned off
- **WHEN** `JOBS_HOURLY` is `0`
- **THEN** only full rounds run

#### Scenario: One round only
- **WHEN** `JOBS_REFRESH_HOURS` is `0`
- **THEN** no small round runs

### Requirement: A small round adds only postings HireLoop does not hold

A small round SHALL NOT import a posting whose apply link is already stored,
open or closed. The next full round SHALL update it. A stored Jobright job
whose employer posting is found SHALL still move to the employer's link.

#### Scenario: A board lists one new posting and one stored
- **WHEN** a small round reads a board that lists both
- **THEN** it adds the new posting and leaves the stored one as it was

### Requirement: A small round never brings a board job's closing forward

A small round SHALL NOT count as a complete read of a board, a failed read or a
"no such board" answer, and SHALL NOT change when a board rests. It SHALL NOT
close a posting because a board no longer lists it. A posting it sees SHALL
count as seen. A public list read whole SHALL close its own postings in a small
round as in a full one.

#### Scenario: An outage between two full rounds
- **WHEN** a board answers empty to two small rounds and to the full round after them
- **THEN** its jobs stay open

#### Scenario: The next full round misses it too
- **WHEN** a second full round in a row also finds the board without a job no round has seen since
- **THEN** the job closes as `gone_from_board`

#### Scenario: A board fails every small round
- **WHEN** a board fails to load in three small rounds
- **THEN** it does not rest, and the next full round reads it

### Requirement: Admins see one message about the boards small rounds could not read

A small round SHALL ask the boards that refused once more after the others,
within their hiring system's reading time. Scrape Health SHALL show one
message with the number of boards whose newest read, in the last day, is a small
round that could not read them, by hiring system and reason. These reads SHALL
NOT appear in the page's other failure counts.

#### Scenario: A refused board answers the second time
- **WHEN** a Workday board refuses a small round and answers when asked again at its end
- **THEN** its new jobs are added and the message does not count it

#### Scenario: Workday refuses
- **WHEN** 36 Workday boards refuse a small round and 5 Oracle boards run out of time
- **THEN** Scrape Health shows one message naming 41 boards: Workday 36 (refused) and Oracle 5 (out of time)

#### Scenario: The boards are read again
- **WHEN** a later round reads all of them
- **THEN** the message is gone
