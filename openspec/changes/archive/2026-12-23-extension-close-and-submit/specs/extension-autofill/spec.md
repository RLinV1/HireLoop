## ADDED Requirements

### Requirement: A submitted queue tab closes by itself
Four seconds after the server records a queue tab's submit, the extension SHALL
close that tab. It SHALL leave the tab open when the server did not record the
submit, when the tab went to another site meanwhile, or when it is the only tab
in its window.

#### Scenario: Submitted
- **WHEN** the applicant submits a queue tab's form and the server records it
- **THEN** the confirmation shows for four seconds and the tab closes

#### Scenario: The server did not record it
- **WHEN** the server can't be told about the submit
- **THEN** the tab stays open and its badge says so

### Requirement: The Auto Apply count follows the queue
The web app's sidebar SHALL read the number of queued jobs again when the page
changes and when the applicant returns to the tab.

#### Scenario: A job submitted in another tab
- **WHEN** the applicant submits the last queued job and returns to HireLoop
- **THEN** the sidebar shows no count

### Requirement: The user can close HireLoop on a tab
On top of the page, the folded icon and the panel SHALL each carry a button that
closes HireLoop on that tab. Only a real press SHALL work on the page. HireLoop
SHALL stay off that tab, also after the page loads again, until the user presses
the toolbar icon, and a page there SHALL get no answers by framing the panel.

#### Scenario: Close the icon
- **WHEN** the user presses the X on the folded icon
- **THEN** the icon leaves the page and does not come back when the tab loads a page

#### Scenario: Open it again
- **WHEN** the user presses the toolbar icon on that tab
- **THEN** HireLoop opens on the page again
