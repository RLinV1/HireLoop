## MODIFIED Requirements

### Requirement: Undo takes back the last swipe

The app SHALL offer Undo for the last swipe that changed the job's stage, and SHALL send swipes to the server in the order they were made, so Undo always takes back the last one. A swipe that can't reach the server changes nothing, so the swipe before it SHALL stay undoable; Undo SHALL be off while a swipe is still being written.

#### Scenario: Undo a right swipe

- **WHEN** the applicant swipes right and presses Undo before the extension starts the job
- **THEN** the job leaves the queue and its card is on top again

#### Scenario: Undo while offline

- **WHEN** Undo can't reach the server
- **THEN** Undo stays available to try again

#### Scenario: A later swipe fails

- **WHEN** the applicant queues one job, then swipes the next while the server can't be reached
- **THEN** the second card comes back on top and Undo still takes the first job out of the queue

## ADDED Requirements

### Requirement: The iOS empty deck says why the matches didn't load

When loading the matches fails, the empty deck SHALL say so with the reason (the server couldn't be reached, or the applicant has no experience to score against) until a load works, after the toast has gone.

#### Scenario: No experience yet

- **WHEN** the server has no profile for the applicant
- **THEN** the empty deck says "Couldn't load your matches." with the sentence to add experience in HireLoop first

### Requirement: The iOS app looks for new matches when it comes back to the front

When the app comes back from the background with an empty deck and no load running, it SHALL load the matches again; on the Auto Apply tab it SHALL read the statistics and the switches again. Cards still on the deck SHALL stay.

#### Scenario: A posting came in while the app was away

- **WHEN** the applicant has seen every match, a new posting comes in, and the app comes back to the front
- **THEN** the new posting is on top of the deck

### Requirement: The iOS app shows only the newest answer for the account

The statistics and the Auto Apply switches SHALL show only the answer to the newest read. An answer that arrives after a newer read, after a save, or after sign-out SHALL be dropped, so one account's numbers never show for the next.

#### Scenario: Signed out while statistics load

- **WHEN** the applicant signs out before the statistics read ends
- **THEN** the late answer is dropped and the next sign-in starts with no statistics shown

### Requirement: The iOS deck reads well with VoiceOver and large text

VoiceOver SHALL read each "Why it matches" line as "Matches: <text>" or "Missing: <text>" and SHALL say the toast's sentence. At the largest text sizes the card's title and facts SHALL stay inside the card (they scroll with the highlights) and the swipe buttons SHALL stay usable.

#### Scenario: Largest text size

- **WHEN** the phone uses the largest accessibility text size
- **THEN** the top card's title is on screen inside the card and the queue button works
