## MODIFIED Requirements

### Requirement: The extension lives in Chrome's side panel
The extension SHALL open in Chrome's own side panel, docked beside the page,
from the toolbar icon and from its keyboard shortcut, unless the user chose
to open it on top of the page. In the side panel it SHALL draw nothing
over the job site's page except the Autofill with HireLoop AI button and
note in a written question's empty box. The side panel SHALL offer connecting to the server, signing in, the review
with its Fill button, and a Settings view (where HireLoop opens, tracking, Autofill button and Auto
Apply checkboxes, Connect Claude, account links).

#### Scenario: Open from the toolbar
- **WHEN** the user clicks the HireLoop toolbar icon and never changed where it opens
- **THEN** Chrome's side panel opens beside the page, and the page is not covered

#### Scenario: Fill with the shortcut
- **WHEN** the user presses Alt+Shift+F on an application
- **THEN** the panel opens in the place the user chose and the page is filled, with its review in that panel

## ADDED Requirements

### Requirement: The user can open HireLoop on top of the page
Settings SHALL let the user choose between Chrome's side panel (the default)
and on top of the page. On top of the page, the same panel SHALL cover the
page's right edge from top to bottom, and SHALL fold to a small HireLoop icon
on that edge. Only a real press SHALL open it from the icon. A change of the
setting SHALL take effect at once.

#### Scenario: Open and fold
- **WHEN** the user chose on top of the page and clicks the toolbar icon
- **THEN** the panel opens over the page's right edge, Chrome's side panel stays closed, and a second click folds the panel to the icon

#### Scenario: Folding keeps the review
- **WHEN** the user folds the panel after a fill and presses the icon
- **THEN** the same review is shown

#### Scenario: The page loads again
- **WHEN** the tab loads a page the extension may still read
- **THEN** the panel comes back open or folded, as it was

#### Scenario: A hiring system's page
- **WHEN** Work on every job site is on and a hiring system's page loads
- **THEN** the folded icon shows without a click on the toolbar icon

#### Scenario: A page Chrome protects
- **WHEN** the user clicks the toolbar icon on a page no extension may draw on
- **THEN** HireLoop opens in its own tab

#### Scenario: Back to the side panel
- **WHEN** the user picks Chrome's side panel in the panel on the page
- **THEN** the side panel opens and the panel and icon leave every page

### Requirement: A page cannot use the panel itself
A panel framed in a page SHALL get answers from the extension only in a tab
where HireLoop put it. Only its one page SHALL be reachable from web pages,
under an address that changes each browser session.

#### Scenario: A page frames the panel
- **WHEN** a web page frames the panel in a tab where HireLoop did not put it
- **THEN** every request from that frame is refused
