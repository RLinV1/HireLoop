## ADDED Requirements

### Requirement: iOS reads the statistics only for their own tab
A swipe or an Undo SHALL NOT read the applications again while the Auto Apply tab is out of sight. Opening the tab SHALL read them.

#### Scenario: Ten right swipes on iOS
- **WHEN** the applicant queues ten jobs and then opens the Auto Apply tab
- **THEN** the app reads the applications once, for the tab
