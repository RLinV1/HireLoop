## MODIFIED Requirements

### Requirement: A resume upload shows a popup until it is read
While an uploaded resume is read, the web app SHALL show a popup with the
file's name, a loading bar and an estimated percentage that never reads 100. The rest of the page SHALL not take clicks, and
the popup SHALL close by itself when the reading ends or fails.

#### Scenario: Uploading a resume
- **WHEN** the user picks a resume file on Resumes, Experiences or a job's resume picker
- **THEN** the popup shows, the menu can't be pressed, and Escape does not close it, though after 90 seconds the popup offers Hide This

#### Scenario: The upload fails
- **WHEN** the server refuses the file
- **THEN** the popup closes and the page says why
