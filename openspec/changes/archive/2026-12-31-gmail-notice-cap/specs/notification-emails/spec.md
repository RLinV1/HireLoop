## ADDED Requirements

### Requirement: Every notice from the user's own Gmail counts toward one daily cap
Every notice email HireLoop sends from a user's own Gmail, whether the extension asked for it or a submit, a failure or a move into needs_you set it off, SHALL count toward the same daily cap. At the cap HireLoop SHALL send nothing more that day. A failure the user was already told about SHALL NOT send a second email.

#### Scenario: A loop of failures
- **WHEN** the extension reports the same application failed again and again
- **THEN** one email goes out for the move into needs_you, and no more

#### Scenario: The cap
- **WHEN** the user's Gmail has sent the day's cap of notices
- **THEN** no further notice email goes out until the next day
