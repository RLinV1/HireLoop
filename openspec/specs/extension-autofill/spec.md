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

### Requirement: A star hidden from screen readers still marks a field required

The extension SHALL treat a field as required when any of its labels holds a required star (`*` or `✱`) or an `abbr` titled "required", including a star marked `aria-hidden`.

#### Scenario: Workday's required listbox with a hidden star

- **WHEN** a listbox's label reads "How Did You Hear About Us?" followed by `<abbr title="required" aria-hidden="true">*</abbr>` and the saved data has no answer for it
- **THEN** the extension flags it "needs you" rather than listing it among optional fields left blank

### Requirement: A saved "how did you hear" answer fills that question

The applicant SHALL be able to save how they heard about jobs in Application Info, and the extension SHALL use that answer for "How did you hear about us?" questions.

#### Scenario: Answer saved

- **WHEN** the applicant saved "LinkedIn" as how they heard about jobs
- **THEN** the extension's facts hold "LinkedIn" for that question and the fill engine tries "LinkedIn" first

#### Scenario: No answer saved

- **WHEN** the applicant saved no answer
- **THEN** the fill engine keeps its default picks ("HireLoop", then "LinkedIn")
