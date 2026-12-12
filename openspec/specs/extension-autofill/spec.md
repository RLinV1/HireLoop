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

### Requirement: The review panel lists only optional blank fields it can name

The review panel SHALL leave out of "Optional fields left blank" any field that has no label, aria label, placeholder, name or known meaning.

#### Scenario: A nameless optional field is left blank

- **WHEN** a page has an optional field with no label, name or known meaning and the saved data does not answer it
- **THEN** the panel does not list it under "Optional fields left blank"

#### Scenario: A named optional field is left blank

- **WHEN** an optional field labelled "Website" is left blank
- **THEN** the panel lists "Website" under "Optional fields left blank"

### Requirement: A form gets the tailored or starred resume
The extension SHALL attach, to a form's resume field, the resume tailored to
the saved posting the page belongs to; else the starred resume, built or
uploaded; else the newest uploaded resume; unless the applicant switched
resume in that tab's panel, in which case it SHALL attach that one.

#### Scenario: A starred built resume
- **WHEN** the starred resume is a built resume and the applicant also has an uploaded file
- **THEN** the form gets the built resume as a PDF

#### Scenario: A resume tailored to this job
- **WHEN** the page's address is under a saved posting's address and a built resume was tailored to that posting
- **THEN** the form gets the tailored resume, marked "Tailored for this job" in the panel

#### Scenario: A switch holds for its tab
- **WHEN** the applicant picks another resume in the panel
- **THEN** that tab's resume field gets the picked resume, and other tabs keep the starred one

### Requirement: The panel shows the resume and its ATS score
The review panel SHALL show the resume the form gets, a link to view it in
HireLoop, a way to switch it, and its ATS score for the job: scored against
the saved posting when the page's address matches one, else against the
page's text.

#### Scenario: A Workday application step under a saved posting
- **WHEN** the page is `.../en-US/careers/job/Remote/Data-Engineer_R123/apply/applyManually` and the Jobs page lists `.../careers/job/Remote/Data-Engineer_R123`
- **THEN** the score reads that posting's description and the panel says it scored against the saved posting

#### Scenario: A page that shows no description
- **WHEN** no saved posting matches and the page's text has no keywords
- **THEN** the panel says the page doesn't show the job's description instead of scoring keywords
