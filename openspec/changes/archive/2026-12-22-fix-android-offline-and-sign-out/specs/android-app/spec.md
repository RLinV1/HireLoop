## ADDED Requirements

### Requirement: A saved session survives a server that can't be reached

When the app opens with a saved session and the server can't be reached, the app SHALL keep the session and show why, with Try again (which opens the account with no password) and Sign out. When the server refuses the session's refresh token, the app SHALL go back to sign-in once, saying the session ended. A network failure SHALL be shown as one plain sentence, never the network library's own words, and an answer the app can't read SHALL be shown as an error, never close the app.

#### Scenario: Server off at launch

- **WHEN** the applicant opens the app with a saved session and the server can't be reached
- **THEN** the app shows that it can't reach HireLoop, keeps the session, and Try again opens the tabs once the server answers

#### Scenario: Session ended at the server

- **WHEN** the server refuses the app's refresh token while the app is open
- **THEN** the app shows the sign-in screen with "Your session ended. Sign in again."

#### Scenario: A page that isn't the API's answer

- **WHEN** the server's address answers with a web page instead of the API's JSON
- **THEN** the app shows an error sentence and keeps running

## MODIFIED Requirements

### Requirement: Undo takes back the last swipe

The app SHALL offer Undo for the last swipe that changed the job's stage. Undo SHALL take a queued job out of the queue, or a skipped job back to no application, and put its card back on top. When the server can't be reached, Undo SHALL stay available to try again; when the server refuses it, Undo SHALL go with the server's reason.

#### Scenario: Undo a right swipe

- **WHEN** the applicant swipes right and presses Undo before the extension starts the job
- **THEN** the job leaves the queue and its card is on top again

#### Scenario: Undo without the server

- **WHEN** the applicant presses Undo and the server can't be reached
- **THEN** the card stays out of the deck, Undo stays available, and a sentence says the server couldn't be reached
