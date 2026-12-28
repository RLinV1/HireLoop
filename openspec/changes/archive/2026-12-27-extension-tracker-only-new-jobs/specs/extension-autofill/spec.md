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

## ADDED Requirements

### Requirement: Add to Tracker saves only the job's own text
The job text Add to Tracker saves SHALL leave out the page's menus, footers, forms and cookie notices, and SHALL be the page as it was before HireLoop filled it, when HireLoop filled it at that address.

#### Scenario: A page with menus and a footer
- **WHEN** the user presses Add to Tracker on a job page with a menu, a footer and an application form
- **THEN** the saved description holds the job's text and none of those

### Requirement: Add to Tracker never sends the address of an ordinary page
To decide whether to offer Add to Tracker, the panel SHALL NOT send the server the address of a page that doesn't look like a job.

#### Scenario: A page that is no job
- **WHEN** the user opens a blog post or a web search
- **THEN** the panel shows no Add to Tracker and sends no address
