## MODIFIED Requirements

### Requirement: Add to Tracker saves the open job without filling it
The panel SHALL offer Add to Tracker on any page it can read, before and after a fill. A press SHALL send the page's link, company, title and job text to the user's server, and SHALL NOT fill, tick or press anything on the page. It SHALL work for a job HireLoop does not list. The job text SHALL leave out the page's menus, footers, forms and cookie notices, and SHALL be the page as it was before HireLoop filled it, when HireLoop filled it at that address.

#### Scenario: A job on a company's own careers page
- **WHEN** the user presses Add to Tracker on a job page HireLoop does not list
- **THEN** the job is on their Tracker with its description and the form is untouched

#### Scenario: A job already applied to
- **WHEN** the user presses it on a job in Applied
- **THEN** the stage stays and the panel says it is already on the Tracker

#### Scenario: A page the panel can't read
- **WHEN** Chrome does not let HireLoop read the page
- **THEN** nothing is sent and the panel says to click the toolbar icon

#### Scenario: A page with menus and a footer
- **WHEN** the user presses Add to Tracker on a job page with a menu, a footer and an application form
- **THEN** the saved description holds the job's text and none of those
