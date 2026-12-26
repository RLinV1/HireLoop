## ADDED Requirements

### Requirement: An upload stays the file the user chose
When the user saves an uploaded resume in onboarding, HireLoop SHALL keep that file and its reading, SHALL NOT make an editable copy of it, and SHALL go on to the next question without opening the resume editor.

#### Scenario: Save an uploaded resume
- **WHEN** the user uploads a resume, checks what HireLoop found and saves it
- **THEN** the work permission question opens, and Documents lists only the uploaded resume

#### Scenario: Go back to the resume step
- **WHEN** the user goes back to the resume step after saving an upload
- **THEN** the step shows the uploaded file

#### Scenario: Build one instead
- **WHEN** the user has no resume and asks HireLoop to build one
- **THEN** the new resume opens in the editor

### Requirement: Onboarding needs to know where the user lives
Onboarding SHALL NOT continue past "Where do you live?" or finish while the location is empty, and SHALL say what is missing.

#### Scenario: An empty location
- **WHEN** the location box is empty
- **THEN** Continue is off and the page asks for a city and state

#### Scenario: The last page opened by its address
- **WHEN** the user opens the links page directly with no location saved and presses Find Jobs
- **THEN** the location question opens with a message
