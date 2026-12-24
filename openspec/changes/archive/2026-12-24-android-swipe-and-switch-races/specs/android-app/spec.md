## MODIFIED Requirements

### Requirement: Undo takes back the last swipe

The app SHALL offer Undo for the last swipe that changed a job's stage, even after later swipes that changed nothing. Undo SHALL take a queued job out of the queue, or a skipped job back to no application, and put its card on top. Swipes SHALL reach the server in order, and Undo SHALL wait for every swipe before it. When the server can't be reached, Undo SHALL stay to try again; when it refuses, Undo SHALL go with its reason.

#### Scenario: Undo a right swipe

- **WHEN** the applicant swipes right and presses Undo before the extension starts the job
- **THEN** the job leaves the queue and its card is on top again

#### Scenario: Undo without the server

- **WHEN** the applicant presses Undo and the server can't be reached
- **THEN** the card stays out of the deck, Undo stays available, and a sentence says the server couldn't be reached

#### Scenario: Two fast swipes

- **WHEN** the applicant swipes right and then left before the first write is done, then presses Undo
- **THEN** the first job stays queued and the second job's skip is taken back

#### Scenario: A swipe that fails after one that worked

- **WHEN** the applicant swipes right, then swipes left while the server can't be reached
- **THEN** the second card comes back on top, and Undo still takes the first job out of the queue

## ADDED Requirements

### Requirement: A card leaves the deck once and comes back in view

The top card SHALL fly out once, the way the first drag, button press or TalkBack action asked, and a press SHALL apply only to the card it was made on. A card the app puts back on top, after a failed swipe or Undo, SHALL be drawn in the middle of the deck.

#### Scenario: Two asks at once

- **WHEN** the top card is asked to go right and left before it has moved
- **THEN** only it leaves, to the right, and the card under it stays

#### Scenario: A fast failure

- **WHEN** a swipe fails before the next frame is drawn
- **THEN** the card is shown in the middle of the deck, not where it flew out to

### Requirement: TalkBack can queue and skip the top card

The top card SHALL offer TalkBack two actions, Add to the auto-apply queue and Skip this job, which do what the right and left swipes do. TalkBack SHALL NOT read the card under it.

#### Scenario: Queue with TalkBack

- **WHEN** a TalkBack user picks Add to the auto-apply queue on the top card
- **THEN** the job is queued and the next card is on top

### Requirement: A new deck waits for the swipes on their way

A new Date Posted or filter choice SHALL deal its deck only after the swipes already made have reached the server, so a job just swiped is not dealt again.

#### Scenario: Filters changed during a slow swipe

- **WHEN** the applicant swipes right and changes the filters before the server has answered
- **THEN** the new deck leaves out the job just queued

### Requirement: An Auto Apply switch shows what the server kept

The Auto Apply tab SHALL save one switch at a time, and a read of the settings that started before or during a save SHALL NOT change the switches. A save still on its way at sign-out SHALL change nothing shown.

#### Scenario: A slow read and a quick tap

- **WHEN** the tab opens on a slow server and the applicant turns Submit for me off before the read comes back
- **THEN** Submit for me stays off

#### Scenario: A double tap

- **WHEN** the applicant taps a switch twice while its save is on its way
- **THEN** one save is sent
