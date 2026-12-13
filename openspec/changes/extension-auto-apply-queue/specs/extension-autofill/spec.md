## ADDED Requirements

### Requirement: Auto Apply opens and fills the queue in tabs

When the applicant presses Start on the web app's Auto Apply page, the extension SHALL open the queued applications in background tabs, at most five at once, fill each one, and tell the server each tab's state: ready when everything it needs is filled, needs_you when a required field, a written question or an account form is left for the applicant. It SHALL never press Submit.

#### Scenario: Start with a full queue

- **WHEN** the applicant presses Start with eight jobs queued
- **THEN** five tabs open in the background, each is filled, and the server gets one fill state for each

#### Scenario: A job that cannot open

- **WHEN** a queued job has no http or https address, or its page does not load
- **THEN** the extension tells the server the job failed and fills the next one

### Requirement: The applicant's own submit finishes a queue job

When the applicant submits a queue tab's form themselves and the page confirms it, the extension SHALL tell the server the job was submitted, once, and the server sends the Submitted email. A queue tab the applicant closes unsubmitted SHALL show as Tab Closed; one closed from the web app SHALL not.

#### Scenario: Submit in a queue tab

- **WHEN** the applicant presses Submit in a queue tab and the page thanks them
- **THEN** the server records the job as submitted once, and the extension sends no second notice

### Requirement: Only the web app's own address can start Auto Apply

The extension SHALL answer Auto Apply's messages (`ping`, `run/open`, `run/status`, `run/show`, `run/close`) only from a page whose origin is exactly the web app address the connected server names, and SHALL send that page job ids and tab states only, never profile data.

#### Scenario: Another site asks

- **WHEN** a job site's page posts an Auto Apply request
- **THEN** nothing answers and no tab opens
