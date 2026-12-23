## ADDED Requirements

### Requirement: The desktop app says when jobs need the applicant

While signed in, the desktop app SHALL look at the applicant's applications in the background and show, from its menu bar or tray icon, how many jobs are queued and how many need the applicant. When the number that need the applicant goes up, it SHALL send a notification, unless the applicant turned notifications off. It SHALL NOT notify for jobs that already needed the applicant at its first look after sign-in.

#### Scenario: A job starts to need the applicant

- **WHEN** a queued job's application moves to needs you and the app looks again
- **THEN** a notification says an application needs the applicant, and clicking it opens Auto Apply in the browser

#### Scenario: Nothing new

- **WHEN** the same jobs need the applicant as at the last look
- **THEN** no notification is sent

#### Scenario: Signed out

- **WHEN** the applicant signs out
- **THEN** the app stops looking and clears the count
