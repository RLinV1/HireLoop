## ADDED Requirements

### Requirement: One student's closed report never closes a job for everyone
When the extension tells the server that a queued job is closed, the server SHALL skip only that student's application. It SHALL close the shared job posting only once two different students have reported it closed. A second report from the same student SHALL NOT count again.

#### Scenario: One report
- **WHEN** one student's batch tab reports a job closed
- **THEN** that student's application is skipped, and the job stays on the Jobs page and in other students' queues

#### Scenario: Two students
- **WHEN** a second student's batch tab also reports the job closed
- **THEN** the job posting is closed

#### Scenario: The same student again
- **WHEN** the same student reports the job closed twice
- **THEN** it counts as one report and the posting stays open
