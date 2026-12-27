## ADDED Requirements

### Requirement: A round that finds the scraping lock taken is tried again soon

When a scraping round does nothing because another round holds the lock, the
jobs service SHALL try again after five minutes, without waiting for its usual
interval.

#### Scenario: A deploy stopped a round
- **WHEN** the service restarts while the stopped round's lock is still held
- **THEN** it tries every five minutes and reads boards once the lock runs out
