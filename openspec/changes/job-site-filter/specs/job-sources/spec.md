## MODIFIED Requirements

### Requirement: A job card names the posting's site
A job card, the job's page, Home's Top Matches, Auto Apply's lists and the Tracker SHALL name the posting's site: the hiring system a company job board read found it on, else the one its application link's host belongs to (the host itself or a subdomain), else Greenhouse for a `?gh_jid=` link, else "Company Site". A posting found through Simplify or Jobright SHALL also name that list, once. A posting with no usable link SHALL show no site.

#### Scenario: A hiring system
- **WHEN** a posting's link is on `boards.greenhouse.io`
- **THEN** its card shows "Greenhouse"

#### Scenario: A hiring system on the company's own domain
- **WHEN** a SuccessFactors company job board lists a posting whose link is on `careers.capgemini.com`
- **THEN** its card shows "SuccessFactors"

#### Scenario: Found through a list
- **WHEN** a posting from Simplify has a link on `recruiting.paylocity.com`
- **THEN** its card shows "Paylocity · via Simplify"

#### Scenario: A company's own careers page
- **WHEN** no company job board lists a posting and HireLoop does not know its link's host
- **THEN** its card shows "Company Site"

## ADDED Requirements

### Requirement: Jobs can be filtered by job site
The Jobs page and a company's page SHALL offer a multi-select Job Site filter of the hiring systems, Simplify, Jobright and Company Site, kept in the address. Picking a list SHALL keep the jobs found through it. An unknown value SHALL be refused.

#### Scenario: Picking a list
- **WHEN** the user picks Simplify
- **THEN** the jobs found through Simplify are listed, whatever system they are on

#### Scenario: An unknown value
- **WHEN** `GET /jobs?job_site=monster` is asked
- **THEN** the API answers 422

### Requirement: A user can turn job sites off
Settings > Job Preferences SHALL list every job site, all ticked until the user unticks one. A job whose site or list is unticked SHALL be left out of the Jobs page, its counts, Best Match, Home's matches, job alerts and auto apply's matches. Saved and applied jobs and a job's own page SHALL be unaffected. A Job Site pick on the Jobs page SHALL win over the setting for that view.

#### Scenario: Either one is off
- **WHEN** Simplify is unticked and a job found through Simplify is on Paylocity
- **THEN** the Jobs page leaves it out

#### Scenario: A new hiring system
- **WHEN** HireLoop learns a new hiring system after the user saved
- **THEN** its jobs are shown

### Requirement: A choice that hides every job is refused
Unticking every site, or every site but Simplify, SHALL be refused.

#### Scenario: Nothing ticked
- **WHEN** the user unticks every site
- **THEN** Save is off and says "Keep at least one job site ticked."

#### Scenario: Only Simplify ticked
- **WHEN** the user unticks every site but Simplify
- **THEN** Save is off and says "Keep at least one site besides Simplify ticked."

### Requirement: A list says when sites are hidden
While sites are hidden, the empty Jobs page and a company's page SHALL say so and link to Job Preferences.

#### Scenario: An empty list with sites hidden
- **WHEN** a user with a hidden site sees no jobs
- **THEN** the page says "Jobs on sites you turned off are hidden." with a link to Job Preferences
