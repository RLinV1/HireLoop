## ADDED Requirements

### Requirement: A job taken back after a restart is dealt once
When the Android app opens again with a saved Undo, it SHALL treat that job as already shown, so Undo puts it back on top once and no refill deals it again.

#### Scenario: Swiping while Undo lands
- **WHEN** the user opens the app again, taps Undo and swipes the next card before the Undo finishes
- **THEN** the job taken back is on the deck once
