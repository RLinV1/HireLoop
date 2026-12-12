## ADDED Requirements

### Requirement: The extension lives in Chrome's side panel
The extension SHALL open in Chrome's own side panel, docked beside the page,
from the toolbar icon and from its keyboard shortcut. It SHALL draw nothing
over the job site's page. The side panel SHALL offer everything the toolbar
popup offered: connecting to the server, signing in, Fill this page, the ATS
score, the auto-track switch, Connect Claude and the account links.

#### Scenario: Open from the toolbar
- **WHEN** the user clicks the HireLoop toolbar icon
- **THEN** Chrome's side panel opens beside the page, and the page is not covered

#### Scenario: Fill with the shortcut
- **WHEN** the user presses Alt+Shift+F on an application
- **THEN** the side panel opens and the page is filled, with its review in the side panel

### Requirement: The review is shown in the side panel
After a fill, the side panel SHALL show that page's review: the resume and
its ATS score, Needs you, the written questions with Draft, Ask Claude and
Insert, the cover letter, what was filled, Track this application and Fill
again. The page's fields SHALL stay in the page; the side panel SHALL get
only what it shows and SHALL ask the page to act.

#### Scenario: Insert a draft
- **WHEN** the user edits a draft in the side panel and presses Insert into form
- **THEN** the page's own question box gets the edited text

#### Scenario: Switch tabs
- **WHEN** the user fills two applications in two tabs and switches between them
- **THEN** the side panel shows each tab's own review, and an unfinished draft stays with its tab

#### Scenario: Show a field
- **WHEN** the user clicks a field's name in the review
- **THEN** the page scrolls to that field and highlights it

## MODIFIED Requirements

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
- **WHEN** the user unticked "Track applications when I submit" in the side panel
- **THEN** a confirmed submit sends nothing to the server, and "Track this application" in the review still works
