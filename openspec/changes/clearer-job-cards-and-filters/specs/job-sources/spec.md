## MODIFIED Requirements

### Requirement: Jobs can be filtered by job site
The Jobs page and a company's page SHALL offer one multi-select Job Site filter in All Filters, of Simplify, Jobright, the hiring systems and Company Site, with Select All, kept in the address. A job matching any pick SHALL be listed. An unknown value SHALL be refused.

#### Scenario: Picking a list
- **WHEN** the user picks Simplify
- **THEN** the jobs found through Simplify are listed, whatever system they are on

#### Scenario: An unknown value
- **WHEN** `GET /jobs?job_site=monster` is asked
- **THEN** the API answers 422

#### Scenario: A source and a site
- **WHEN** the user picks Simplify and Ashby
- **THEN** jobs found through Simplify and jobs on Ashby are listed

### Requirement: A user can turn job sites off
Settings > Job Preferences SHALL list the job sources (Company Job Boards, Simplify and Jobright), all ticked until the user unticks one. A job whose source is unticked SHALL be left out of the Jobs page, its counts, Best Match, Home's matches, job alerts and auto apply's matches. Saved and applied jobs and a job's own page SHALL be unaffected. A Job Site pick on the Jobs page SHALL win over the setting for that view.

#### Scenario: Either one is off
- **WHEN** Simplify is unticked and a job found through Simplify is on Paylocity
- **THEN** the Jobs page leaves it out

#### Scenario: A new hiring system
- **WHEN** a hiring system was hidden before the setting listed sources, or HireLoop learns a new one
- **THEN** its jobs are shown

## ADDED Requirements

### Requirement: Every option picked narrows nothing
A filter SHALL list only jobs whose posting states one of its picks. With every option of Workplace, Job Type, Experience Level, Start Date or Job Site picked, that filter SHALL list every job, also those whose posting doesn't state it. Sponsors Visas SHALL list only jobs whose posting says it sponsors.

#### Scenario: Every workplace picked
- **WHEN** the user picks On-Site, Hybrid and Remote and a posting states no workplace
- **THEN** the job is listed

#### Scenario: One workplace picked
- **WHEN** the user picks Remote and a posting states no workplace
- **THEN** the job is not listed

### Requirement: A job card says what is not listed
A job card and a job's page SHALL name each detail the posting doesn't state ("Workplace not listed") in place of an empty space.

#### Scenario: No salary
- **WHEN** a posting states no salary
- **THEN** its card reads "Salary not listed"
