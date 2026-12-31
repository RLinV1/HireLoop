## ADDED Requirements

### Requirement: Swipes finish sending after the Android app closes
A swipe or Undo on its way to the server SHALL go on after Back closes the app, for as long as Android keeps the app's process. One that does not land SHALL stay saved and be sent at the next open. The next open SHALL wait for swipes still on their way before it deals, at most 5 seconds.

#### Scenario: Back right after a swipe
- **WHEN** the applicant queues a job and presses Back at once
- **THEN** the job is queued on the server without opening the app again

#### Scenario: Android ends the process first
- **WHEN** Android ends the app before a swipe lands
- **THEN** the swipe is sent at the next open

### Requirement: Android reads the statistics only for their own tab
A swipe or an Undo SHALL NOT read the applications again while the Auto Apply tab is out of sight. Opening the tab SHALL read them.

#### Scenario: Ten right swipes on Android
- **WHEN** the applicant queues ten jobs and then opens the Auto Apply tab
- **THEN** the app reads the applications once, for the tab
