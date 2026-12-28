## ADDED Requirements

### Requirement: A skipped job can be queued again
A skipped job's Auto Apply button SHALL work as on a job with no application, and pressing it SHALL queue the job. Start Auto Apply and the swipe matches SHALL still leave skipped jobs out.

#### Scenario: Auto Apply on a skipped job
- **WHEN** the user removed a job from Up Next and later presses Auto Apply on its card
- **THEN** the job is queued

#### Scenario: A batch after a skip
- **WHEN** the user starts Auto Apply with a skipped job among the best matches
- **THEN** the skipped job is not queued
