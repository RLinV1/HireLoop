## ADDED Requirements

### Requirement: A quick flick swipes
A quick flick of at least 32 pixels SHALL swipe the top card the way it moved, even when the drag is shorter than the threshold. A drag that pauses or turns back before the student lets go SHALL NOT count as a flick, and a quick pull back SHALL keep the card.

#### Scenario: Flick to the right
- **WHEN** the student flicks a card quickly to the right and lets go
- **THEN** the job is queued

#### Scenario: A slow, short drag
- **WHEN** the student drags a card a little, waits, and lets go
- **THEN** the card returns and nothing is queued or skipped

### Requirement: The key facts fit a small phone
On a phone the card SHALL show the title and company beside the logo, so the pay, the facts and two short reasons show without scrolling on a 375 by 667 screen.

#### Scenario: A small phone
- **WHEN** a card with pay, six facts and two short reasons shows on a 375 by 667 screen
- **THEN** all of them are in view
