## ADDED Requirements

### Requirement: A job already applied to says so
When a tab opens a job on a hiring system the extension knows and the person is signed in, the extension SHALL ask the connected server about that address, and for an application at Applied, Interviewing, Offer or Rejected SHALL show a closable notice in a corner of the page and the same line in the panel, with the date or the stage and a link to it in the Tracker.

#### Scenario: The application form of an applied job
- **WHEN** a person who applied to a job on Dec 30, 2026 opens that job's application form
- **THEN** the page shows "You already applied to this job", "Applied Dec 30, 2026" and View in Tracker

#### Scenario: Another job at the same company
- **WHEN** the person opens a different job of that company
- **THEN** no notice shows

#### Scenario: The tab moves to another job without a page load
- **WHEN** a single-page site moves from the applied job to another
- **THEN** the notice is removed, and a late answer for the first job is not drawn

#### Scenario: Closed
- **WHEN** the person closes the notice and the same tab opens that job again
- **THEN** no notice shows on the page

### Requirement: The notice is unobtrusive
The notice SHALL NOT take focus or block the page.

#### Scenario: A form under the notice
- **WHEN** the notice shows on an application form
- **THEN** focus stays where it was and the form can be used

### Requirement: Only the applicant's own application on that job is reported
The server SHALL match only the applicant's own applications, by the exact link or the hiring system's job id, never the link without its query.

#### Scenario: A link that differs only in its query
- **WHEN** the person applied to the job at one query and opens another
- **THEN** the server answers null

### Requirement: Only hiring-system job pages are asked about
The extension SHALL send an address for this only when it is on a hiring system it knows and can name one job, SHALL NOT ask for Auto Apply's own tabs or while a submit is being confirmed, and SHALL ask a server without the route no more than once.

#### Scenario: Ordinary browsing
- **WHEN** a tab opens any other site, or a company's list of jobs
- **THEN** nothing is sent

#### Scenario: An older server
- **WHEN** the server answers 404
- **THEN** the extension shows nothing and does not ask again
