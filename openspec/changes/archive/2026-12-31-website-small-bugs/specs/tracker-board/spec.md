## ADDED Requirements

### Requirement: Not Interested on a saved job can be undone
When the user presses Not Interested on a job they saved, the website SHALL say that the job also leaves the Tracker, and Undo SHALL save the job again.

#### Scenario: Undo on a saved job
- **WHEN** the user presses Not Interested on a saved job, then Undo
- **THEN** the job is saved again and shows on the Tracker
