## MODIFIED Requirements

### Requirement: A submitted queue tab closes by itself
Four seconds after the server records a queue tab's submit, the extension SHALL
close that tab. It SHALL leave the tab open when the server did not record the
submit or when the tab went to another site or another job meanwhile. A change
after the `?` of the same page that names no other job SHALL NOT keep it open.
It SHALL close even as the only tab in its window.

#### Scenario: Submitted
- **WHEN** the applicant submits a queue tab's form and the server records it
- **THEN** the confirmation shows for four seconds and the tab closes

#### Scenario: The server did not record it
- **WHEN** the server can't be told about the submit
- **THEN** the tab stays open and its badge says so

#### Scenario: Alone in its window
- **WHEN** the submitted tab is the only one in its window
- **THEN** the tab closes, and its window with it

#### Scenario: The page changes the end of its address
- **WHEN** a submitted form shows its thank-you and drops `step=application` from its address
- **THEN** the tab closes

#### Scenario: Another job on the same page
- **WHEN** the applicant opens a job named by a different `jobId` within the four seconds
- **THEN** the tab stays open
