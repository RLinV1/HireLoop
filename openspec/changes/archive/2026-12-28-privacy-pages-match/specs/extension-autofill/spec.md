## MODIFIED Requirements

### Requirement: Answers are saved while the application is In Progress
While a tracked application is not yet submitted, the extension SHALL save
the form's questions and answers to the applicant's own server as a draft,
about three seconds after the last change and when the page is left, and SHALL
mark which answers HireLoop AI wrote. Each save SHALL replace the last one,
keeping answers from earlier steps of the same form. Nothing SHALL be saved
while the extension is signed out.

#### Scenario: The applicant never presses Submit
- **WHEN** the applicant fills a form, types an answer and closes the tab without submitting
- **THEN** the job stays In Progress and its page shows those answers under Answers So Far

#### Scenario: An answer is cleared
- **WHEN** the applicant empties a box whose answer was saved
- **THEN** the next save drops that answer

## ADDED Requirements

### Requirement: The privacy policy names only controls that exist
The extension's privacy policy SHALL name only buttons and settings that the
extension or the website's Auto Apply settings show.

#### Scenario: A setting is removed
- **WHEN** a setting is removed from the side panel and the policy still names it
- **THEN** the extension's tests fail
