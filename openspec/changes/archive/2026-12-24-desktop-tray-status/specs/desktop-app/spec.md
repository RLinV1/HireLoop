## ADDED Requirements

### Requirement: The desktop tray says when its look failed

When the desktop app's background look at the applications fails, its tray menu SHALL keep the last counts and add a line saying the server couldn't be reached (or couldn't be checked) and when a look last worked. The line SHALL go at the next look that works. With no counts yet, the menu SHALL show only that line, not "Checking your queue…".

#### Scenario: The server stops answering

- **WHEN** a look can't reach the server after an earlier look worked
- **THEN** the menu shows the earlier counts and "Couldn't reach your server · last checked" with that look's time

#### Scenario: The server is back

- **WHEN** a later look works
- **THEN** the failure line goes and the menu shows the new counts

#### Scenario: The first look fails

- **WHEN** the first look after sign-in can't reach the server
- **THEN** the menu says "Couldn't reach your server" instead of "Checking your queue…"

### Requirement: The desktop window's focus looks are held back for 30 seconds

When its window comes to the front, the desktop app SHALL look at the applications and the Swipe setting only if its last such look, or the sign-in, was at least 30 seconds ago, or a swipe or Undo came since, or the last look couldn't reach the server.

#### Scenario: Switching windows often

- **WHEN** the window comes to the front several times within 30 seconds of the last look, with no swipe between
- **THEN** the app makes no calls for it

#### Scenario: A swipe came since

- **WHEN** the applicant swiped and the window comes to the front within 30 seconds
- **THEN** the app looks at both once
