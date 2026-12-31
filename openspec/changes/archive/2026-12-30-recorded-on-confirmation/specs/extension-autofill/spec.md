## ADDED Requirements

### Requirement: The page says the application was submitted
Once the server has recorded a submit, the extension SHALL open an Application Submitted pop-up on that tab's page. It SHALL name the job, say HireLoop recorded it, and link to the job in the Tracker when the server names its website. It SHALL stay until the person closes it or the tab closes. It SHALL NOT open when the server did not record the submit.

#### Scenario: An Auto Apply tab
- **WHEN** a queue tab's submit is recorded and the tab is about to close
- **THEN** the pop-up also says that the tab closes by itself

#### Scenario: A form outside the queue
- **WHEN** the applicant submits a form they filled in their own tab and it is recorded
- **THEN** the pop-up opens, and the tab stays open

#### Scenario: The person closes it
- **WHEN** the person presses Done or Esc
- **THEN** the pop-up goes and the page can be used

#### Scenario: The server is down
- **WHEN** the server can't be told about the submit
- **THEN** no pop-up opens

### Requirement: Rippling's confirmation address is known
The extension SHALL count a Rippling application address with `step=confirmation` as a confirmation, so a recorded queue tab there closes even when the address gained the job's id.

#### Scenario: The address gains a job id
- **WHEN** a recorded Rippling tab goes from `?step=application` to `?jobBoardSlug=loop&jobId=<id>&step=confirmation`
- **THEN** the tab closes
