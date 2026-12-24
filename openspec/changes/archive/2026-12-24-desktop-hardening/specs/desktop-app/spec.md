## MODIFIED Requirements

### Requirement: The desktop app says when jobs need the applicant

While signed in, the desktop app SHALL look at the applicant's applications in the background and show, from its menu bar or tray icon, how many jobs are queued and how many need the applicant. It SHALL look again after a swipe right or its Undo. When the number that need the applicant goes up, it SHALL send a notification, unless the applicant turned notifications off. It SHALL NOT notify for jobs that already needed the applicant at its first look after sign-in.

#### Scenario: A job starts to need the applicant

- **WHEN** a queued job's application moves to needs you and the app looks again
- **THEN** a notification says an application needs the applicant, and clicking it opens Auto Apply in the browser

#### Scenario: Nothing new

- **WHEN** the same jobs need the applicant as at the last look
- **THEN** no notification is sent

#### Scenario: Signed out

- **WHEN** the applicant signs out
- **THEN** the app stops looking and clears the count

#### Scenario: A swipe right changes the queue

- **WHEN** the applicant swipes right or undoes a swipe right, even while a look is already running
- **THEN** the app looks at the applications again after it, so the tray's counts include the change

## ADDED Requirements

### Requirement: A desktop swipe takes one card per press

The desktop app SHALL swipe at most one card per key press or click: a held key's repeats SHALL NOT swipe, and a press while the last swiped card is still leaving SHALL be ignored, so no card is queued or skipped before the applicant sees it.

#### Scenario: A held arrow key

- **WHEN** the applicant holds the right arrow on the Swipe tab
- **THEN** only the top card is queued, and the next card is on top

#### Scenario: A double click

- **WHEN** the applicant double-clicks Skip
- **THEN** only the top card is skipped

### Requirement: The desktop window comes back as it was

The desktop app SHALL reopen its window maximized when it was closed maximized, at its last normal size otherwise. When the window's page or the website's page crashes, the app SHALL recover: the window's page loads again still signed in (at most once a minute), and the HireLoop tab says the website stopped and offers to open it again.

#### Scenario: Closed maximized

- **WHEN** the applicant closes the maximized window and opens the app again
- **THEN** the window opens maximized

#### Scenario: The website's page crashes

- **WHEN** the HireLoop tab's page crashes
- **THEN** the tab says the website stopped working, and Open loads it again

#### Scenario: The window's page crashes

- **WHEN** the window's own page crashes
- **THEN** it loads again, still signed in
