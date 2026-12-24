## ADDED Requirements

### Requirement: A queue tab follows a posting's Apply link

When a queue tab first lands on a page with no application form, and every Apply control of the job is a plain Apply link to one https address, the extension SHALL open that address in the same tab, once for the job. Controls in the site's nav, header and footer are not the job's; those in a header or footer inside `main`, `article` or `section` are. It SHALL never press a button or click a link, never add to the address, and never navigate a tab that is not the queue's.

#### Scenario: One Apply link

- **WHEN** a queued job's page is a description with an "Apply now" link to its form
- **THEN** the tab opens that link and the form is filled

#### Scenario: A manual fill

- **WHEN** the applicant presses Fill on a tab that is not the queue's
- **THEN** the tab is not navigated

### Requirement: A followed link stays with the posting's company

The address SHALL be followed only on the page's own host name and company (and not another posting), or from a company's own site to a known hiring system the extension may open. No link SHALL be followed from Jobvite `/careers/`, Dayforce `CandidatePortal`, SuccessFactors, `myworkdaysite.com` or Paylocity.

#### Scenario: A link somewhere else

- **WHEN** the only Apply link leads to a site that is neither the page's own nor a known hiring system
- **THEN** the tab is not navigated and says to press Apply

### Requirement: Nothing is followed past a control that may send

Nothing SHALL be followed when an Apply control may send: a button of a form with text boxes or beside typed boxes with no form, or a one-click or easy apply, or any other control starting with "Apply" that leads elsewhere ("Apply filters" and "Apply with/via/using" a named service aside). "I'm interested" and links with `data-method` or to a document or archive SHALL not be followed. A form the extension filled SHALL never be left.

#### Scenario: A one-page form

- **WHEN** the form's own Submit button reads "Apply now"
- **THEN** the tab is not told to press it and does not leave the form

#### Scenario: A link that may send the application

- **WHEN** the only Apply control reads "I'm interested"
- **THEN** the tab is not navigated and says to press Apply

#### Scenario: A button that may send at once

- **WHEN** the only Apply control reads "1-Click Apply", or submits boxes that can be typed in
- **THEN** the tab is not navigated and is not told to press it

### Requirement: A waiting queue tab says why

A queue tab that cannot reach a form SHALL give its reason in the toolbar badge title, the side panel and `run/status`: `press_apply` for an Apply control it will not press or follow, `press_fill` for a waiting tab that moved to a page the queue may not fill, `bot_check` for a check that the applicant is a person, `site_down` for a page that never loads. The web app's Auto Apply page SHALL show the reason, and its usual words when none is sent.

#### Scenario: An Apply button

- **WHEN** a queued job's page has an Apply button and no form
- **THEN** the tab says "Press Apply on this page when you are ready to apply. On some sites that sends it at once. HireLoop fills a form that opens here; if it doesn't, press Fill in the HireLoop side panel."

### Requirement: A form that appears later is filled

A waiting tab SHALL fill the form that the applicant's own press draws, keep what the applicant answered meanwhile, and clear its reason.

#### Scenario: The applicant presses Apply

- **WHEN** the applicant presses Apply and the same tab draws the form, with or without loading a new page
- **THEN** the form is filled and the reason is cleared, and nothing the applicant typed meanwhile is written over

#### Scenario: The applicant answers during a fill

- **WHEN** the applicant types in a box, or picks from a native list, radio group or checkbox, while the fill is running
- **THEN** that answer is kept

#### Scenario: A manual fill on a waiting tab

- **WHEN** a tab says `press_fill` and the applicant's Fill finds fields
- **THEN** the reason is cleared

### Requirement: A page that never loads stays queued

A page that never loads SHALL leave the job queued, hold none of the five slots, and once closed SHALL not be offered again in the same browser session unless picked.

#### Scenario: A dead tab taken elsewhere

- **WHEN** a tab says `site_down` and the applicant goes to a site that is not the posting's and not a hiring system
- **THEN** nothing is filled there

#### Scenario: A site that is offline

- **WHEN** a queued job's page never loads
- **THEN** the job stays queued, the tab says the site is not answering, and the job is not reported as failed

## MODIFIED Requirements

### Requirement: Auto Apply opens and fills the queue in tabs

When the applicant presses Start on the web app's Auto Apply page, the extension SHALL open the queued applications in background tabs, at most five at once, fill each one, and tell the server each tab's state: ready when everything it needs is filled, needs_you when a required field, a written question or an account form is left for the applicant. It SHALL never press Submit.

#### Scenario: Start with a full queue

- **WHEN** the applicant presses Start with eight jobs queued
- **THEN** five tabs open in the background, each is filled, and the server gets one fill state for each

#### Scenario: A job that cannot open

- **WHEN** a queued job has no http or https address, or the extension may not enter the page it loaded
- **THEN** the extension tells the server the job failed and fills the next one

### Requirement: A queued job opens on the page that holds its form

When the posting's site keeps its application form on a page of its own, Auto Apply SHALL open the queued job on that page: Lever `/apply`, Ashby `/application`, Rippling `/apply`, Workable `/apply/`, Oracle `/apply/email`, iCIMS `/login`, TikTok `/resume/<id>/apply`, Paylocity `/Recruiting/Jobs/Apply/<id>` and Jobvite `/<company>/job/<id>/apply`. Any other address SHALL open as given.

#### Scenario: A Lever posting

- **WHEN** a queued job's address is a Lever posting such as `https://jobs.lever.co/acme/<id>`
- **THEN** its tab opens on `https://jobs.lever.co/acme/<id>/apply`

#### Scenario: An iCIMS posting with a query

- **WHEN** a queued job's address is an iCIMS posting ending in `/job?mobile=false`
- **THEN** its tab opens on the same page ending in `/login?mobile=false`

#### Scenario: A TikTok posting

- **WHEN** a queued job's address is `https://lifeattiktok.com/search/<id>`
- **THEN** its tab opens on `https://lifeattiktok.com/resume/<id>/apply`, which asks the applicant to sign in to TikTok, and the extension does not sign in

#### Scenario: The address already is the form

- **WHEN** a queued job's address already ends in the form page, such as `/apply` on Lever or `/apply/email` on Oracle
- **THEN** its tab opens on that address unchanged

#### Scenario: Not a hiring system's posting

- **WHEN** a queued job's address is a company page, a hiring system's list of jobs, or a host that only looks like a hiring system
- **THEN** its tab opens on that address unchanged

#### Scenario: A Paylocity posting

- **WHEN** a queued job's address is `https://recruiting.paylocity.com/Recruiting/Jobs/Details/<id>`
- **THEN** its tab opens on `https://recruiting.paylocity.com/Recruiting/Jobs/Apply/<id>`
