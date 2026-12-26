# website-swipe Specification

## Purpose

How the Swipe page on the website shows a match as a card and takes a swipe, so a student can decide on a job from its key facts.

## Requirements

### Requirement: Cards show the job's key facts
A Swipe card SHALL show the company, title, match score when there is one, pay, each fact the posting states, up to four reasons it fits, the posting's description, and View Full Job. It SHALL NOT draw a fact the posting does not state, except that missing pay reads Pay Not Listed.

#### Scenario: Pay stated
- **WHEN** a posting states its pay
- **THEN** the card shows the pay

#### Scenario: No facts stated
- **WHEN** a posting states no pay or other facts
- **THEN** the card shows Pay Not Listed and no empty chips

#### Scenario: Wide window
- **WHEN** the Swipe page is shown on a wide window
- **THEN** the card spans the page, with the facts beside the description

#### Scenario: Description unavailable
- **WHEN** the description is missing or cannot be read
- **THEN** the card says so and can still be swiped

#### Scenario: Opening the posting
- **WHEN** the student presses View Full Job
- **THEN** the whole description opens in a popup over the deck, and neither the pointer nor the arrow keys swipe a card while it is open

### Requirement: Swiping a card
A drag past the threshold, the Queue or Skip button, or an arrow key SHALL swipe the top card once: right queues the job and left skips it. A shorter or cancelled drag SHALL put the card back. A swipe the server refuses SHALL put the card back on top with the reason.

#### Scenario: Short drag
- **WHEN** the student drags a card a little and lets go
- **THEN** the card returns and nothing is queued or skipped

#### Scenario: Keyboard shortcut
- **WHEN** the student presses an arrow key with a modifier, or holds it down
- **THEN** no further card is swiped

#### Scenario: Fast second swipe
- **WHEN** the student swipes again while the last card is still leaving
- **THEN** the next card is swiped

### Requirement: Reduced motion
With reduced motion set, the deck SHALL NOT tilt a card or fly it off.

#### Scenario: Swipe with reduced motion
- **WHEN** a student who prefers reduced motion swipes a card
- **THEN** the next card shows at once
