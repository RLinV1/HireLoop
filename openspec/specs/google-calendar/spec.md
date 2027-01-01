# google-calendar Specification

## Purpose

Interviews and deadlines from HireLoop, on a calendar of its own in each person's Google account.

## Requirements

### Requirement: Connect Google Calendar
When the operator turned Google Calendar on, Settings > Integrations SHALL offer Connect, which asks Google only for the calendars HireLoop makes and the account's email address. The connection SHALL be finished only by the signed-in person who started it, and its token SHALL be stored encrypted and never answered.

#### Scenario: Connecting
- **WHEN** a person presses Connect and allows it at Google
- **THEN** Integrations shows the Google account and a calendar named HireLoop appears in it

#### Scenario: Google opens outside the app
- **WHEN** a phone or desktop app opens Google in the system browser and the person allows it there
- **THEN** the app's own row shows the account within a few seconds

#### Scenario: The server has it off
- **WHEN** the operator did not turn Google Calendar on
- **THEN** the row says Not Set Up and Connect cannot be pressed

#### Scenario: Another person's link
- **WHEN** a Google sign-in started by one person is finished by another
- **THEN** it is refused and nothing is stored

### Requirement: Keep the HireLoop calendar current
HireLoop SHALL put the person's own interviews, assessments and follow-ups, the Apply By day of each job not applied to, and the Answer By day of each offer on the HireLoop calendar, and SHALL carry a change or a removal over within a few minutes. It SHALL add no date already past, and SHALL never read or change another calendar.

#### Scenario: A moved interview
- **WHEN** a person changes an interview in HireLoop
- **THEN** the same event moves in Google Calendar and no second one appears

#### Scenario: Applying
- **WHEN** a person applies to a job with an Apply By day
- **THEN** that day leaves the calendar

#### Scenario: A suggestion from an email
- **WHEN** an event came from an email
- **THEN** it is not put on the calendar

#### Scenario: Google ended the sign-in
- **WHEN** Google no longer accepts the saved sign-in
- **THEN** HireLoop stops trying and Integrations asks the person to connect again

### Requirement: Disconnect Google Calendar
Disconnecting SHALL ask first, then delete the HireLoop calendar and the saved sign-in. It SHALL leave a Gmail connection on the same Google account working, and disconnecting Gmail SHALL leave Google Calendar working.

#### Scenario: Gmail uses the same account
- **WHEN** a person disconnects Google Calendar while Gmail is connected with the same Google account
- **THEN** the HireLoop calendar is gone and Gmail still works

#### Scenario: Google cannot be reached
- **WHEN** the calendar cannot be deleted at Google
- **THEN** the sign-in is still forgotten and the person is told to delete the calendar there
