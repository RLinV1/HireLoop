## MODIFIED Requirements

### Requirement: A job card names the posting's site
A job card, the job's page, Home's Top Matches, Auto Apply's lists and the Tracker SHALL name the posting's site: the hiring system a company job board read found it on, else the one its application link's host belongs to (the host itself or a subdomain), else Greenhouse for a `?gh_jid=` link, else "Company Site". A posting found through Simplify or Jobright SHALL name that list first, and any other posting "Company Job Board" first. A posting with no usable link SHALL show no site.

#### Scenario: A hiring system
- **WHEN** a posting's link is on `boards.greenhouse.io`
- **THEN** its card shows "Company Job Board · Greenhouse"

#### Scenario: A hiring system on the company's own domain
- **WHEN** a SuccessFactors company job board lists a posting whose link is on `careers.capgemini.com`
- **THEN** its card shows "Company Job Board · SuccessFactors"

#### Scenario: Found through a list
- **WHEN** a posting from Simplify has a link on `recruiting.paylocity.com`
- **THEN** its card shows "Simplify · Paylocity"

#### Scenario: A company's own careers page
- **WHEN** no company job board lists a posting and HireLoop does not know its link's host
- **THEN** its card shows "Company Job Board · Company Site"

### Requirement: Jobs can be filtered by job site
The Jobs page and a company's page SHALL offer a multi-select Source filter (Company Job Boards, Simplify and Jobright), in the filter row where it fits, and a multi-select Job Site filter of the hiring systems and Company Site with Select All, both kept in the address. Picks in both SHALL narrow each other. An unknown value SHALL be refused.

#### Scenario: Picking a list
- **WHEN** the user picks Simplify
- **THEN** the jobs found through Simplify are listed, whatever system they are on

#### Scenario: An unknown value
- **WHEN** `GET /jobs?job_site=monster` is asked
- **THEN** the API answers 422

#### Scenario: A source and a site
- **WHEN** the user picks Company Job Boards and Ashby
- **THEN** only Ashby jobs a company job board listed are shown

### Requirement: A user can turn job sites off
Settings > Job Preferences SHALL list the job sources (Company Job Boards, Simplify and Jobright), all ticked until the user unticks one. A job whose source is unticked SHALL be left out of the Jobs page, its counts, Best Match, Home's matches, job alerts and auto apply's matches. Saved and applied jobs and a job's own page SHALL be unaffected. A Source or Job Site pick on the Jobs page SHALL win over the setting for that view.

#### Scenario: Either one is off
- **WHEN** Simplify is unticked and a job found through Simplify is on Paylocity
- **THEN** the Jobs page leaves it out

#### Scenario: A new hiring system
- **WHEN** a hiring system was hidden before the setting listed sources, or HireLoop learns a new one
- **THEN** its jobs are shown

### Requirement: A choice that hides every job is refused
Unticking every source SHALL be refused.

#### Scenario: Nothing ticked
- **WHEN** the user unticks every source
- **THEN** Save is off and says "Keep at least one job source on."

#### Scenario: Only Simplify ticked
- **WHEN** the user unticks every source but Simplify
- **THEN** the choice saves and only jobs found through Simplify are listed

### Requirement: A list says when sites are hidden
While sources are hidden, the empty Jobs page and a company's page SHALL say so and link to Job Preferences.

#### Scenario: An empty list with sites hidden
- **WHEN** a user with a hidden source sees no jobs
- **THEN** the page says "Jobs from sources you turned off are hidden." with a link to Job Preferences

## ADDED Requirements

### Requirement: The public lists are read before the first round
Unless `JOBS_LISTS=0`, the `jobs` service SHALL read Simplify's and Jobright's lists when it starts, before its first board cycle, and again after each round's boards.

#### Scenario: A new install
- **WHEN** the stack starts with an empty database
- **THEN** jobs from the lists show before the first board cycle ends
