## MODIFIED Requirements

### Requirement: Not Interested on a saved job can be undone
When the user presses Not Interested on a job they saved, the website SHALL say that the job also leaves the Tracker, and Undo SHALL save the job again. Undo SHALL keep everything the job held on the Tracker: its notes, Apply By, offer and events. Undo on a skipped job SHALL delete its application only when the application holds nothing of the user's.

#### Scenario: Undo on a saved job
- **WHEN** the user presses Not Interested on a saved job, then Undo
- **THEN** the job is saved again and shows on the Tracker

#### Scenario: Undo keeps the job's notes
- **WHEN** the user presses Not Interested on a saved job that has notes, an Apply By date or an offer, then Undo
- **THEN** the job is saved again with the same notes, Apply By date and offer

#### Scenario: Undo on a job that was never saved
- **WHEN** the user presses Not Interested on a job they never saved, then Undo
- **THEN** the job has no application again and can show in the matches
