## ADDED Requirements

### Requirement: The page says HireLoop recorded the application
Once the server has recorded a submit, the extension SHALL show a short note on that tab's page saying HireLoop recorded the application, for ten seconds. It SHALL NOT show the note when the server did not record the submit.

#### Scenario: An Auto Apply tab
- **WHEN** a queue tab's submit is recorded and the tab is about to close
- **THEN** the page says HireLoop recorded the application and that the tab closes by itself

#### Scenario: A form outside the queue
- **WHEN** the applicant submits a form they filled in their own tab and it is recorded
- **THEN** the page says HireLoop recorded the application, and the tab stays open

#### Scenario: The server is down
- **WHEN** the server can't be told about the submit
- **THEN** the page shows no note

### Requirement: Rippling's confirmation address is known
The extension SHALL count a Rippling application address with `step=confirmation` as a confirmation, so a recorded queue tab there closes even when the address gained the job's id.

#### Scenario: The address gains a job id
- **WHEN** a recorded Rippling tab goes from `?step=application` to `?jobBoardSlug=loop&jobId=<id>&step=confirmation`
- **THEN** the tab closes
