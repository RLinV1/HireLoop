## MODIFIED Requirements

### Requirement: The hiring system's own resume autofill is left alone
The extension SHALL NOT attach a file to a file field whose label says it
autofills the application from a resume, or that sits in a small box saying
it autofills, or will automatically fill out, the application while the page
has another file field for the resume.

#### Scenario: Ashby's Autofill from resume box
- **WHEN** a page has an unlabelled file field in a box reading "Autofill from resume. Upload your resume here to autofill key application fields." and a file field labelled "Resume"
- **THEN** the first is not matched and nothing is attached to it, and the second gets the resume

#### Scenario: Paylocity's Apply with resume box
- **WHEN** a page has a file field in a box reading "Upload your resume and we'll automatically fill out your application" and another resume upload
- **THEN** nothing is attached to the first, and the second gets the resume

## ADDED Requirements

### Requirement: A label that says (required) marks a field required
The extension SHALL treat "(required)" in a field's or group's label as it
treats a star.

#### Scenario: Paylocity's First Name
- **WHEN** a field with no `required` attribute is labelled "First Name (required)"
- **THEN** the field is required, and a blank one is listed under Needs you
