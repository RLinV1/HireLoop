## ADDED Requirements

### Requirement: The page says the application was submitted
Once the server has recorded a submit, the extension SHALL open an Application Submitted pop-up on that tab's page. It SHALL name the job, say HireLoop recorded it, and link to the job in the Tracker when the server names its website. It SHALL follow the panel's Appearance setting. It SHALL stay until the person closes it or the tab closes. It SHALL NOT open when the server did not record the submit.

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

## MODIFIED Requirements

### Requirement: A submitted queue tab closes by itself
Two seconds after the server records a queue tab's submit, the extension SHALL
close that tab. It SHALL close any other tab in the HireLoop tab group the same way. It SHALL leave the tab open when the server did not record the
submit or when the tab went to another site or another job meanwhile. A change
after the `?` of the same page that names no other job SHALL NOT keep it open.
It SHALL close even as the only tab in its window.

#### Scenario: Submitted
- **WHEN** the applicant submits a queue tab's form and the server records it
- **THEN** the confirmation shows for two seconds and the tab closes

#### Scenario: The server did not record it
- **WHEN** the server can't be told about the submit
- **THEN** the tab stays open and its badge says so

#### Scenario: A tab Auto Apply did not open
- **WHEN** a job's Apply link opened a new tab in the HireLoop group and its submit is recorded
- **THEN** that tab closes after two seconds

#### Scenario: A tab outside the group
- **WHEN** the applicant submits in their own tab, or in a group of their own
- **THEN** the tab stays open

#### Scenario: Alone in its window
- **WHEN** the submitted tab is the only one in its window
- **THEN** the tab closes, and its window with it

#### Scenario: The page changes the end of its address
- **WHEN** a submitted form shows its thank-you and drops `step=application` from its address
- **THEN** the tab closes

#### Scenario: Another job on the same page
- **WHEN** the applicant opens a job named by a different `jobId` within the two seconds
- **THEN** the tab stays open
