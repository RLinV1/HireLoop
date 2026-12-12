# extension-autofill Specification

## Purpose

How HireLoop's Chrome extension fills job applications from the user's own
HireLoop data, for the user to review. It never submits. Design notes:
`extension/README.md`.

## Requirements

### Requirement: Self-identification answers fill option fields only
The extension SHALL match the self-identification facts (gender, race,
Hispanic or Latino, veteran status, disability status, pronouns,
transgender, sexual orientation) only to option fields: a select, radio
group, checkbox group, button group, combobox, listbox or single checkbox.

#### Scenario: A text box whose id names the form
- **WHEN** a text box is labelled "Employee ID (if applicable)" and its id is `selfIdentifiedDisabilityData--employeeId`
- **THEN** it is not matched to disability status

#### Scenario: A disability listbox
- **WHEN** a listbox is labelled "Disability Status"
- **THEN** it is matched to disability status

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
autofills the application from a resume, or that sits in a small box saying
so while the page has another file field for the resume.

#### Scenario: Ashby's Autofill from resume box
- **WHEN** a page has an unlabelled file field in a box reading "Autofill from resume. Upload your resume here to autofill key application fields." and a file field labelled "Resume"
- **THEN** the first is not matched and nothing is attached to it, and the second gets the resume

### Requirement: The review panel lists only optional blank fields it can name

The review panel SHALL leave out of "Optional fields left blank" any field that has no label, aria label, placeholder, name or known meaning.

#### Scenario: A nameless optional field is left blank

- **WHEN** a page has an optional field with no label, name or known meaning and the saved data does not answer it
- **THEN** the panel does not list it under "Optional fields left blank"

#### Scenario: A named optional field is left blank

- **WHEN** an optional field labelled "Website" is left blank
- **THEN** the panel lists "Website" under "Optional fields left blank"

### Requirement: A star hidden from screen readers still marks a field required

The extension SHALL treat a field as required when any of its labels holds a required star (`*` or `✱`) or an `abbr` titled "required", including a star marked `aria-hidden`.

#### Scenario: Workday's required listbox with a hidden star

- **WHEN** a listbox's label reads "How Did You Hear About Us?" followed by `<abbr title="required" aria-hidden="true">*</abbr>` and the saved data has no answer for it
- **THEN** the extension flags it "needs you" rather than listing it among optional fields left blank
