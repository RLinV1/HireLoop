## ADDED Requirements

### Requirement: A graduation date field gets the date, not the degree
The extension SHALL match a field whose label names a graduation or
completion date to the graduation date, even when the label also mentions a
degree.

#### Scenario: Ashby's graduation date with degree help text
- **WHEN** a text field is labelled "Graduation Date or Anticipated Graduation Date For most recent or in progress degree."
- **THEN** it is matched to graduation, not degree

#### Scenario: A plain degree question
- **WHEN** a select is labelled "Highest degree earned"
- **THEN** it is matched to degree

### Requirement: The hiring system's own resume autofill is left alone
The extension SHALL NOT attach a file to a file field whose label says it
autofills the application from a resume.

#### Scenario: Ashby's Autofill from resume box
- **WHEN** a file field is labelled "Autofill from resume. Upload your resume here to autofill key application fields."
- **THEN** it is not matched to the resume and nothing is attached to it
