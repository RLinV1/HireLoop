## ADDED Requirements

### Requirement: The iOS deck is done only when no swipe is on its way

A load of the matches that read the server while a swipe was still being written SHALL NOT mark the deck as having no more matches; the swipe's landing SHALL load again. A refill asked for once the deck is full again SHALL read nothing. The empty deck SHALL show the spinner while swipes are on their way.

#### Scenario: Swipes faster than the server

- **WHEN** the applicant swipes the last three cards while the server is slow and presses Check again
- **THEN** the deck is not marked as having seen every match, and once the swipes land it holds the next matches

#### Scenario: The last match

- **WHEN** the applicant's last swipes land and the server has no other match
- **THEN** the deck says the applicant has seen every match

### Requirement: The iOS app keeps unsent swipes and Undo when it is killed

The app SHALL save, at each change, the swipes not yet written and the last swipe Undo can take back, with the account and server they belong to. The next sign-in to that account SHALL send the unsent swipes in swipe order before it deals and SHALL offer that Undo. Another account SHALL NOT get them, and sign-out SHALL drop them.

#### Scenario: Killed while a swipe is on its way

- **WHEN** the applicant swipes right, iOS kills the app before the server answers, and the applicant opens the app again
- **THEN** the job is queued and is not dealt again

#### Scenario: Undo after a relaunch

- **WHEN** the applicant swipes right, the app is killed, and the applicant opens it again
- **THEN** Undo is offered and takes the job out of the queue

#### Scenario: Still offline at the relaunch

- **WHEN** an unsent swipe can't reach the server at the next launch
- **THEN** its card is back on top with the reason, to swipe again
