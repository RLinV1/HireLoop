## ADDED Requirements

### Requirement: A swipe that changed nothing keeps the earlier Undo

A swipe the server answers with the job's existing stage ("already in your queue", "you already applied") changes nothing, so the iOS app SHALL keep offering Undo for the swipe before it, as the Android app does.

#### Scenario: The next job was already queued

- **WHEN** the applicant skips one job, then swipes right on a job that is already in the queue
- **THEN** the app says the job is already in the queue and Undo still takes back the skip

### Requirement: An iOS website tab that reaches the login page gets the app's session

When a website tab's address becomes the website's `/login` page, whether by a full page load or by the website's own in-page navigation, the iOS app SHALL hand it the app's session (at most once a minute), as the Android app does.

#### Scenario: The website's router moves to the login page

- **WHEN** the website sends a signed-out tab to `/login` without loading a new page
- **THEN** the app hands the tab its session instead of leaving the website's own login page shown

### Requirement: The iOS app keeps saved swipes out of backups

The iOS app SHALL keep the unsent swipes and saved Undo, with the account and server they belong to, in the Keychain for this device only, never in the settings that go into backups. A value an older version left in the settings SHALL be moved once, and the first launch after an install SHALL drop any left from an earlier install.

#### Scenario: Updating from an older version

- **WHEN** an older version left unsent swipes in the settings and the applicant updates the app
- **THEN** the swipes are moved to the Keychain and removed from the settings, and the next sign-in to that account still sends them

### Requirement: The iOS Auto Apply settings read with missing keys

The iOS app SHALL read the Auto Apply settings even when the server leaves a key out, taking the same defaults as the Android app and the website: Submit for me on, Tick terms on, Swipe off.

#### Scenario: An older server

- **WHEN** the server's answer has no `tick_terms` or `swipe_deck` key
- **THEN** the Auto Apply tab shows the switches with those defaults instead of failing
