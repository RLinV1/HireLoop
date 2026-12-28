## MODIFIED Requirements

### Requirement: One screen and one big Fill button

The side panel SHALL show the review layout as its main screen, with one full-width button right under the counts: Fill before a fill, Fill again after. While a fill runs the button SHALL be disabled and read Filling…. The review SHALL have no End review button.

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
- **THEN** it shows the same layout headed "Allow HireLoop on job sites", with one line to press Fill and choose Allow once or click the toolbar icon, and sends nothing to the server

#### Scenario: Settings
- **WHEN** the user opens Settings
- **THEN** it holds the Track, Autofill button and automatic answers checkboxes and a link to Auto Apply, and no choice about job sites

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
- **WHEN** a hiring system's page loads and Chrome's Site access allows it
- **THEN** the folded icon shows without a click on the toolbar icon

#### Scenario: A page Chrome protects
- **WHEN** the user clicks the toolbar icon on a page no extension may draw on
- **THEN** HireLoop opens in its own tab

#### Scenario: Back to the side panel
- **WHEN** the user picks Chrome's side panel in the panel on the page
- **THEN** the side panel opens and the panel and icon leave every page

### Requirement: Forget server removes every permission it granted
Forget server SHALL sign out, clear the saved server and web app addresses,
and remove the host permissions asked for at run time for the server and the web app.
`https://*/*` is a required permission and SHALL stay.

#### Scenario: Forgetting a server after allowing Auto Apply
- **WHEN** the applicant connected to a server on plain http and presses Forget server
- **THEN** the extension no longer holds the server's and web app's plain-http host permissions

### Requirement: Fill asks for job-site access on a press, never before

Installing the extension SHALL give it access to https sites, with no setting for it. When the person limited Site access in Chrome, pressing Fill on a tab the panel cannot read SHALL ask Chrome for `https://*/*` in the click, then show that job and fill that same tab. If declined, the toolbar-icon message stays and nothing is asked again until the next press. With that access the panel SHALL send nothing to the server for a page that is not a job or hiring page, and SHALL say "Open a job to fill it."

#### Scenario: Allowed
- **WHEN** the user presses Fill on a tab the panel cannot read and allows
- **THEN** the panel shows that job and fills that tab, even if the user switched tabs while Chrome asked

#### Scenario: Declined
- **WHEN** the user declines
- **THEN** nothing is filled, the toolbar-icon message shows, and Chrome is not asked again until the next press

#### Scenario: Not a job page
- **WHEN** the panel can read a page that is not a job or hiring page
- **THEN** it says "Open a job to fill it." and sends nothing to the server, and Fill still works

#### Scenario: A saved job with no score
- **WHEN** the page matches a saved job
- **THEN** the panel shows its score, or one line that the saved job has no description, never a request to fill

## ADDED Requirements

### Requirement: Auto Apply works on job sites without a setting

The extension SHALL require `https://*/*` at install and SHALL NOT show a choice about job sites. When Chrome keeps it off the queue's sites, the Auto Apply page SHALL say to set Site access to On all sites in Chrome.

#### Scenario: A new install

- **WHEN** the applicant installs the extension, signs in and starts Auto Apply
- **THEN** the queue opens with no other step

#### Scenario: Site access limited in Chrome

- **WHEN** no queued job's site may be opened
- **THEN** nothing opens and the page says how to change Site access
