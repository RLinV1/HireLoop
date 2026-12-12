## ADDED Requirements

### Requirement: Job sites scroll as a bar
The demo page SHALL show the job sites as cards in a row that drifts sideways,
pauses while pointed at, and stands still (scrollable by hand) when the
visitor asks for reduced motion.

#### Scenario: A visitor reads a card
- **WHEN** the pointer rests on the job sites bar
- **THEN** the bar stops moving

### Requirement: Placeholder reviews are marked as examples
Every review on the demo page that is not from a real person SHALL carry an
"Example review" tag and name no real person.

#### Scenario: The placeholder reviews
- **WHEN** a visitor opens `/demo`
- **THEN** each review card shows "Example review" and a generic "Sample user" attribution
