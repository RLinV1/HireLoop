## ADDED Requirements

### Requirement: A saved Undo is offered for a day
The Android app SHALL offer an Undo saved from before the app was killed only within a day of the deck's last change. After that it SHALL drop the Undo and still send the unsent swipes.

#### Scenario: Opened two days later
- **WHEN** the applicant swipes, the app is killed and it is opened again two days later
- **THEN** Undo is not offered, and the swipe stays as the server took it
