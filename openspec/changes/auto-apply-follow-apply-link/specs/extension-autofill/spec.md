## ADDED Requirements

### Requirement: A queue tab follows a posting's Apply link

When a queue tab first lands on a page with no application form, and every Apply control outside the site's nav, header, footer and typed-in forms is a plain Apply link (not "I'm interested" or a one-click or easy apply) to one https address, the extension SHALL open that address in the same tab, once for the job, only when it is on the page's own site (and not another posting) or a known hiring system the extension may open, and on a shared hiring host only on the same host name and for the same company. It SHALL never leave a form it filled. It SHALL never press a button or click a link, SHALL never add anything to the address, and SHALL never navigate a tab that is not the queue's.

#### Scenario: One Apply link

- **WHEN** a queued job's page is a description with an "Apply now" link to its form
- **THEN** the tab opens that link and the form is filled

#### Scenario: A link somewhere else

- **WHEN** the only Apply link leads to a site that is neither the page's own nor a known hiring system
- **THEN** the tab is not navigated and says to press Apply

#### Scenario: A one-page form

- **WHEN** the form's own Submit button reads "Apply now"
- **THEN** the tab is not told to press it and does not leave the form

#### Scenario: A link that may send the application

- **WHEN** the only Apply control reads "I'm interested" or "1-Click Apply"
- **THEN** the tab is not navigated and says to press Apply

#### Scenario: A manual fill

- **WHEN** the applicant presses Fill on a tab that is not the queue's
- **THEN** the tab is not navigated

### Requirement: A waiting queue tab says why

A queue tab that cannot reach a form SHALL give its reason in the toolbar badge title, the side panel and `run/status`: `press_apply` for an Apply control it will not press or follow, `press_fill` for a waiting tab that moved to a page the queue may not fill, `bot_check` for a check that the applicant is a person, `site_down` for a page that never loads. The web app's Auto Apply page SHALL show the reason, and its usual words when none is sent. A page that never loads SHALL leave the job queued, hold none of the five slots, and once closed SHALL not be offered again in the same browser session unless picked.

#### Scenario: An Apply button

- **WHEN** a queued job's page has an Apply button and no form
- **THEN** the tab says "Press Apply on this page. HireLoop fills a form that opens here; if it doesn't, press Fill in the HireLoop side panel."

#### Scenario: The applicant presses Apply

- **WHEN** the applicant presses Apply and the same tab draws the form, with or without loading a new page
- **THEN** the form is filled and the reason is cleared, and nothing the applicant typed meanwhile is written over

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
