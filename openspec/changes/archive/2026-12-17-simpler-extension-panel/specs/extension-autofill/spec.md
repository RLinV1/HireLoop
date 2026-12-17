## MODIFIED Requirements

### Requirement: The extension lives in Chrome's side panel
The extension SHALL open in Chrome's own side panel, docked beside the page,
from the toolbar icon and from its keyboard shortcut. It SHALL draw nothing
over the job site's page except the Autofill with HireLoop AI button and
note in a written question's empty box. The side panel SHALL offer connecting to the server, signing in, the review
with its Fill button, and a Settings view (tracking, Autofill button and Auto
Apply checkboxes, Connect Claude, account links).

#### Scenario: Open from the toolbar
- **WHEN** the user clicks the HireLoop toolbar icon
- **THEN** Chrome's side panel opens beside the page, and the page is not covered

#### Scenario: Fill with the shortcut
- **WHEN** the user presses Alt+Shift+F on an application
- **THEN** the side panel opens and the page is filled, with its review in the side panel

### Requirement: The review is shown in the side panel
The side panel SHALL show the page's review, also before a fill (counts at 0): the resume
and its ATS score, Needs you, the written questions as a list, the cover letter,
what was filled, and one Fill or Fill again button. It SHALL NOT show an Ask Claude box, a Draft
answer or Insert into form button, a Track this application button or
Possible connections. The page's fields SHALL stay in the page; the side
panel SHALL get only what it shows and SHALL ask the page to act.

#### Scenario: Switch tabs
- **WHEN** the user fills two applications in two tabs and switches between them
- **THEN** the side panel shows each tab's own review

#### Scenario: Show a field
- **WHEN** the user clicks a field's name, or a written question, in the review
- **THEN** the page scrolls to that field and highlights it

#### Scenario: Insert a draft
- **WHEN** the form has a written question
- **THEN** the panel only lists it, with no Draft answer or Insert into form button, and the draft comes from the button in the page's own box

### Requirement: The resume is picked before the fill
The review SHALL offer, before a fill, the applicant's resumes for the
active tab with the one its form gets selected, and SHALL keep a pick for
that tab only, so the fill attaches the picked resume.

#### Scenario: Picking another resume before pressing Fill
- **WHEN** the applicant picks "backend.pdf" in the Resume and ATS score box and presses Fill
- **THEN** the form's resume field gets backend.pdf and its text fields are filled from that resume

#### Scenario: Another tab
- **WHEN** the applicant picked a resume on one tab
- **THEN** a form in another tab still gets its own resume (tailored, else starred)

## ADDED Requirements

### Requirement: One screen and one big Fill button

The side panel SHALL show the review layout as its main screen, with one full-width button pinned at its bottom: Fill before a fill, Fill again after. While a fill runs the button SHALL be disabled and read Filling…. The review SHALL have no End review button.

#### Scenario: Before a fill
- **WHEN** a job page is open and nothing was filled
- **THEN** the panel shows the job, the counts at 0 and one button reading Fill, and the page is unchanged

#### Scenario: While filling
- **WHEN** a fill runs, including a Workday step that fills itself
- **THEN** the same button is disabled and reads Filling…, then reads Fill again, also when the fill fails

#### Scenario: No score before a fill without a saved posting
- **WHEN** the panel is open before a fill and no saved posting matches the page
- **THEN** it shows "Fill to see your ATS score." with no number, and asks for a model pass only when the user presses its button

#### Scenario: The panel cannot read the page address
- **WHEN** the active tab's address and title are not available to the panel
- **THEN** it shows the same layout with "Click the HireLoop icon in the toolbar to use this page.", sends nothing to the server, and redraws after the icon is clicked

#### Scenario: Settings
- **WHEN** the user opens Settings
- **THEN** it holds the Track, Autofill button and Auto Apply checkboxes, and unticking Auto Apply gives back the job-site permission but not the server's

### Requirement: Cancel stops a slow fill

After a fill has run for 5 seconds the panel SHALL show Cancel beside the grey Filling… button. Cancel SHALL stop the fill in every frame of the tab, on a message only the side panel can send: nothing more is typed, filled fields stay, required fields not reached are listed as "Not filled: you stopped it", no later Workday step fills itself, and a queue tab is not reported ready. The button reads Stopping… until the page says it stopped, or 3 seconds.

#### Scenario: A fill takes too long
- **WHEN** a fill has run for 5 seconds
- **THEN** Cancel appears beside Filling…, at least 44px high, and the main button does not move

#### Scenario: Cancel pressed mid-form
- **WHEN** the user presses Cancel after some fields were filled
- **THEN** those stay filled, no later field is typed, the rest stand under Needs you, the panel says "Stopped. Press Fill again to finish.", and Fill again finishes the rest

#### Scenario: A web page sends the stop message
- **WHEN** a web page or another extension sends the stop message
- **THEN** the fill goes on
