## ADDED Requirements

### Requirement: The Swipe deck keeps the keyboard and announces the next job
After a swipe made while the keyboard focus is inside the card, the website's Swipe deck SHALL move the focus to the deck. After any swipe it SHALL announce the job now showing to screen readers.

#### Scenario: A swipe from inside the card
- **WHEN** the focus is on View Full Job and the user presses the right arrow key
- **THEN** the job is queued, the focus is on the deck, and the next job's title and company are announced

#### Scenario: A swipe with the button
- **WHEN** the user presses Skip with the keyboard
- **THEN** the focus stays on Skip and the next job is announced
