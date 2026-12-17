## ADDED Requirements

### Requirement: The resume goes only into a resume upload
The extension SHALL attach the resume only to an upload whose label, nearby question or heading names a resume or CV, or that names nothing. It SHALL leave any other upload empty.

#### Scenario: A transcript upload on Workday
- **WHEN** an upload's label is "Select files" and the question beside it asks for a transcript
- **THEN** the resume is not attached
- **AND** the upload is reported as needing the applicant, with the question

#### Scenario: The Resume/CV upload
- **WHEN** an upload sits under the heading or question "Resume/CV"
- **THEN** the resume is attached

#### Scenario: Two uploads on one form
- **WHEN** a form has a "Resume" upload and then a "Transcript" upload
- **THEN** the resume goes only into the first
