## MODIFIED Requirements

### Requirement: Undo takes back the last swipe

The app SHALL offer Undo for the last swipe that changed the job's stage. Undo SHALL take a queued job out of the queue, or a skipped job back to no application, and put its card back on top. Swipes SHALL reach the server in the order they were made, and Undo SHALL wait for every swipe before it, so it takes back the last one however fast the swipes came. When the server can't be reached, Undo SHALL stay available to try again; when the server refuses it, Undo SHALL go with the server's reason.

#### Scenario: Undo a right swipe

- **WHEN** the applicant swipes right and presses Undo before the extension starts the job
- **THEN** the job leaves the queue and its card is on top again

#### Scenario: Undo without the server

- **WHEN** the applicant presses Undo and the server can't be reached
- **THEN** the card stays out of the deck, Undo stays available, and a sentence says the server couldn't be reached

#### Scenario: Two fast swipes

- **WHEN** the applicant swipes right and then left before the first write is done, then presses Undo
- **THEN** the first job stays queued and the second job's skip is taken back
