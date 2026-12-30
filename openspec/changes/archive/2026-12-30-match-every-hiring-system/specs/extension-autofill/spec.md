## MODIFIED Requirements

### Requirement: Add to Tracker saves the open job without filling it
The panel SHALL offer Add to Tracker, before and after a fill, only on a page that looks like a job posting and is not a job HireLoop lists or the applicant tracks. When the server can't say whether it has the job, the panel SHALL offer it. A press SHALL send the page's link, company, title and job text to the user's server, and SHALL NOT fill, tick or press anything on the page.

#### Scenario: A job on a company's own careers page
- **WHEN** the user presses Add to Tracker on a job page HireLoop does not list
- **THEN** the job is on their Tracker with its description and the form is untouched

#### Scenario: A job already applied to
- **WHEN** the user presses it on a job in Applied
- **THEN** the stage stays and the panel says it is already on the Tracker

#### Scenario: A page the panel can't read
- **WHEN** Chrome does not let HireLoop read the page
- **THEN** nothing is sent and the panel says to click the toolbar icon

#### Scenario: A job HireLoop has
- **WHEN** the open page is a job on the Jobs page or on the user's Tracker
- **THEN** the panel shows no Add to Tracker

#### Scenario: A listed Workday job at another address
- **WHEN** the Jobs page lists a Workday job and the user opens it with a language, another letter case or an application step in its address
- **THEN** the panel shows no Add to Tracker

#### Scenario: A listed job at another address on any hiring system
- **WHEN** the Jobs page lists a job by its employer's link and the user opens the same job at another of its addresses, such as its form, another language or another site of the same company
- **THEN** the panel shows no Add to Tracker

#### Scenario: Another job on the same site
- **WHEN** the open page has a different job id from every listed job
- **THEN** the panel offers Add to Tracker
