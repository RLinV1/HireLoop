## ADDED Requirements

### Requirement: Refused boards are asked again in the same round
When a hiring system refuses a board, the server's scraper SHALL ask that board again in the same round after a pause of a few minutes, at most three more times, and only within the time a round gives that hiring system. It SHALL send the same plain request each time and SHALL never go around the refusal.

#### Scenario: A short spell of refusals
- **WHEN** Workday refuses a board and answers it three minutes later
- **THEN** the board is read in that round and is not counted as left for the next one

#### Scenario: Workday keeps refusing
- **WHEN** a board refuses every time it is asked
- **THEN** it is left for the next round with no failure recorded

## MODIFIED Requirements

### Requirement: Workday refusals are waited out briefly

The scraper SHALL ask a refused Workday request at most five more times, and SHALL
stop asking a Workday data center after 25 refusals with no answer between them, until
its next look at the refused boards. A board it does not read for either reason SHALL
record no failure.

#### Scenario: A random refusal

- **WHEN** Workday answers 429 once and then answers
- **THEN** the board is read

#### Scenario: A site that blocks us

- **WHEN** 25 requests in a row are refused
- **THEN** that data center's boards not yet read are left for a later look or run and record no failure
