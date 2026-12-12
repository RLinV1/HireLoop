# profile Specification

## Purpose

How My Profile shows the user as an employer sees them and holds the
standard application answers HireLoop fills into job applications.

## Requirements

### Requirement: Application answers are edited on My Profile
My Profile SHALL show the Work Authorization, Application Answers and Voluntary Self-Identification cards, each an editable form that saves to the user's application answers. Application Info SHALL NOT show them.

#### Scenario: The user opens My Profile
- **WHEN** a signed-in user opens `/profile`
- **THEN** the Work Authorization, Application Answers and Voluntary Self-Identification cards show under Contact & Links
- **AND** the Self-Identification answers stay hidden until the user presses Show

#### Scenario: The user saves an answer
- **WHEN** the user changes Visa Sponsorship on My Profile and presses Save
- **THEN** the answer is saved and the Chrome extension fills the new answer

#### Scenario: The user opens Application Info
- **WHEN** the user opens Auto Apply's Application Info tab
- **THEN** its menu lists Answer Bank and Files only

### Requirement: Old answer addresses forward to My Profile
The addresses `/auto-apply/info/work-authorization`, `/auto-apply/info/self-identification` and `/auto-apply/info/application-answers` SHALL forward to the matching card on `/profile`.

#### Scenario: An old bookmark
- **WHEN** the user opens `/auto-apply/info/work-authorization`
- **THEN** the browser lands on `/profile#section-work-authorization` with that card in view

### Requirement: Unsaved answer edits are guarded on My Profile
Leaving My Profile through a link while an answer card holds unsaved changes SHALL ask "Discard Your Changes?" first.

#### Scenario: A link out with an unsaved edit
- **WHEN** the user changes an answer without saving and clicks Jobs in the sidebar
- **THEN** the page asks "Discard Your Changes?" and stays until the user discards
