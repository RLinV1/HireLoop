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
