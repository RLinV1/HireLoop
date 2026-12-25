## ADDED Requirements

### Requirement: The Android deck keeps unsent swipes and Undo when the app is killed

The Android app SHALL keep the swipes still on their way to the server and the swipe Undo would take back on the phone, encrypted with the session, for that server and applicant. At the next sign-in or launch it SHALL send the unsent swipes again, in order, before it deals cards, and SHALL offer that Undo. Sign-out SHALL clear them.

#### Scenario: A swipe the app never sent

- **WHEN** the system kills the app while a right swipe is still on its way, and the applicant opens the app again
- **THEN** the job is queued, its card isn't dealt again, and Undo takes it back

#### Scenario: Undo after the app closes

- **WHEN** the applicant swipes right, closes the app and opens it again
- **THEN** Undo takes the job out of the queue

#### Scenario: Another account

- **WHEN** the phone signs in to another server or applicant
- **THEN** the swipes saved for the earlier one are dropped, never sent

## MODIFIED Requirements

### Requirement: An Auto Apply switch shows what the server kept

The Auto Apply tab SHALL save one switch at a time, and a read of the settings that started before or during a save SHALL NOT change the switches, nor SHALL a read that a newer read overtook, as on iOS. A save still on its way at sign-out SHALL change nothing shown.

#### Scenario: A slow read and a quick tap

- **WHEN** the tab opens on a slow server and the applicant turns Submit for me off before the read comes back
- **THEN** Submit for me stays off

#### Scenario: A double tap

- **WHEN** the applicant taps a switch twice while its save is on its way
- **THEN** one save is sent

#### Scenario: Two reads out of order

- **WHEN** the tab opens twice and the first read comes back after the second
- **THEN** the switches show the second read's settings
