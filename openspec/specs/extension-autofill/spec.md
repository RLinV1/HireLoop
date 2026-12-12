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

### Requirement: The user's own submit is tracked as Applied
After the user fills a page with the extension, the extension SHALL watch
for the user's own press of a submit control on it, and SHALL never press
one itself. When the page then shows that the application went in, the
extension SHALL add the job to the user's applications tracker at the
Applied stage, with its company, title, posting link and the date, once
per submit, unless the user turned auto-track off.

#### Scenario: A thank-you after the user's submit
- **WHEN** the user presses "Submit application" on a filled form and the page then says "Thank you for applying"
- **THEN** the job is on the user's tracker as Applied, dated today

#### Scenario: A confirmation page loads
- **WHEN** the user's submit loads the hiring system's confirmation page (such as Greenhouse's `/confirmation`)
- **THEN** the job of the form they submitted, at the form's posting link, is tracked as Applied

#### Scenario: The submit fails
- **WHEN** the user presses Submit and the page shows an error instead of a confirmation
- **THEN** nothing is tracked

#### Scenario: Words that were already there
- **WHEN** the form page already said "application submitted" before the user pressed Submit
- **THEN** those words alone track nothing

#### Scenario: The job is already on the tracker
- **WHEN** the user submits a job they saved earlier
- **THEN** that application moves to Applied and no second one is added

#### Scenario: Auto-track turned off
- **WHEN** the user unticked "Track applications when I submit" in the popup
- **THEN** a confirmed submit sends nothing to the server, and "Track this application" in the panel still works
