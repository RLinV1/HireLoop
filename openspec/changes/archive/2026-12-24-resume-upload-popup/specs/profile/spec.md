## ADDED Requirements

### Requirement: A resume upload shows a popup until it is read
While an uploaded resume is read, the web app SHALL show a popup with the
file's name and a loading bar. The rest of the page SHALL not take clicks, and
the popup SHALL close by itself when the reading ends or fails.

#### Scenario: Uploading a resume
- **WHEN** the user picks a resume file on Resumes, Experiences or a job's resume picker
- **THEN** the popup shows, the menu can't be pressed, and Escape does not close it, though after 90 seconds the popup offers Hide This

#### Scenario: The upload fails
- **WHEN** the server refuses the file
- **THEN** the popup closes and the page says why

### Requirement: A new primary resume's personal info is reviewed
After an upload on the Resumes page becomes the primary resume, the web app
SHALL open the personal info review when the resume differs from the profile.
Nothing SHALL change in the profile until the user accepts it.

#### Scenario: A newer resume replaces a deleted one
- **WHEN** the user deletes their only resume and uploads one with another phone number
- **THEN** the review opens with the current and the new number, and the profile changes only when the user presses Update Personal Info

#### Scenario: Nothing differs
- **WHEN** the uploaded primary resume says what the profile says
- **THEN** no review opens
