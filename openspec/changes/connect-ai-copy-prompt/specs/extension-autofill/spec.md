## MODIFIED Requirements

### Requirement: The extension lives in Chrome's side panel
The extension SHALL open in Chrome's own side panel, beside the page, from the
toolbar icon and its keyboard shortcut, unless the user chose to open it on
top of the page. In the side panel it SHALL draw nothing over the page except
the Autofill with HireLoop AI button and note. The panel SHALL offer connecting
to the server, signing in, the review with its Fill button, and Settings
(where HireLoop opens, tracking, Autofill button, Auto Apply, Connect Your AI,
account links).

#### Scenario: Open from the toolbar
- **WHEN** the user clicks the HireLoop toolbar icon and never changed where it opens
- **THEN** Chrome's side panel opens beside the page, and the page is not covered

#### Scenario: Fill with the shortcut
- **WHEN** the user presses Alt+Shift+F on an application
- **THEN** the panel opens in the place the user chose and the page is filled, with its review in that panel

## ADDED Requirements

### Requirement: The review says when HireLoop submits
The review SHALL tell the user to review every field, and that HireLoop submits only in Auto Apply with Submit for Me on.

#### Scenario: Read the review's footer
- **WHEN** a page's review is shown
- **THEN** its footer does not claim that HireLoop never submits
