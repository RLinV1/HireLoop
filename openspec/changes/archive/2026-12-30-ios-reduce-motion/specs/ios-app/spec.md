## ADDED Requirements

### Requirement: The iOS deck respects Reduce Motion
With the phone's Reduce Motion on, a card that is queued or skipped SHALL leave the deck with no throw and no rotation of its own.

#### Scenario: A button press with Reduce Motion on
- **WHEN** Reduce Motion is on and the applicant presses Queue
- **THEN** the next card shows at once and the job is queued
