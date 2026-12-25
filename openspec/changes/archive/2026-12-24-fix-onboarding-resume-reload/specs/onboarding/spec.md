## ADDED Requirements

### Requirement: Onboarding does not ask again for a saved resume

When the account already holds an uploaded resume or a built resume not tailored to a job, onboarding's resume step SHALL show the newest of them in place of "Do you have a resume?", and SHALL offer Replace Resume, which opens the upload.

#### Scenario: A reload after saving a resume

- **WHEN** the user saves a resume on the resume step and reloads the page
- **THEN** the step shows that resume and does not ask whether they have one

#### Scenario: Replace the saved resume

- **WHEN** the user presses Replace Resume on the resume step
- **THEN** the upload opens, and the saved resume stays until they save another

#### Scenario: A reload before saving

- **WHEN** the user answers Yes, I have one and reloads before saving a resume
- **THEN** the step opens on the upload, for the same account in the same tab
