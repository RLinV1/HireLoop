## ADDED Requirements

### Requirement: Application changes made elsewhere show without a reload
While a signed-in page is visible, the website SHALL read the person's application stages again when the tab is shown and at least every 15 seconds, and SHALL update the job lists and the pages that show applications. A failed read SHALL change nothing, and an answer asked for before the person's own change SHALL NOT undo that change.

#### Scenario: The extension submits a queued job
- **WHEN** the Jobs page shows a job as Queued, the extension submits it in another tab, and the person comes back
- **THEN** the job leaves the Jobs page without a reload

#### Scenario: The Tracker is open beside it
- **WHEN** the Tracker is visible in one window while a job is submitted in another
- **THEN** the job shows as Applied within about 15 seconds

#### Scenario: The server can't be reached
- **WHEN** the read fails
- **THEN** every job keeps the stage it shows
