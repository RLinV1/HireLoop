## ADDED Requirements

### Requirement: An iOS Auto Apply switch saves one at a time

The iOS Auto Apply tab SHALL save one switch at a time, as the Android app does, and a read of the settings that started before or during a save, or that a newer read overtook, SHALL NOT change the switches. A save or read still on its way at sign-out SHALL change nothing shown.

#### Scenario: A double tap on iOS

- **WHEN** the applicant taps a switch twice before the first save ends, even before the switches redraw as disabled
- **THEN** one save is sent and the switch shows what the server kept

#### Scenario: A slow read and a quick tap on iOS

- **WHEN** the tab opens on a slow server and the applicant turns Submit for me off before the read comes back
- **THEN** Submit for me stays off

#### Scenario: Signed out while a switch saves on iOS

- **WHEN** the applicant signs out before a switch's save ends
- **THEN** the late answer is dropped and the next sign-in's tab starts with nothing shown
