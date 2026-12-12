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
