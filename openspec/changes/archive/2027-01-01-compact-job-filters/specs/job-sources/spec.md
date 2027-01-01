## MODIFIED Requirements

### Requirement: Jobs can be filtered by job site
The Jobs page and a company's page SHALL offer one multi-select Job Site filter in All Filters, of Simplify, Jobright, the hiring systems and Company Site, with Select All, kept in the address. It SHALL be a search field with a dropdown list. A job matching any pick SHALL be listed. An unknown value SHALL be refused.

#### Scenario: Picking a list
- **WHEN** the user picks Simplify
- **THEN** the jobs found through Simplify are listed, whatever system they are on

#### Scenario: An unknown value
- **WHEN** `GET /jobs?job_site=monster` is asked
- **THEN** the API answers 422

#### Scenario: A source and a site
- **WHEN** the user picks Simplify and Ashby
- **THEN** jobs found through Simplify and jobs on Ashby are listed

#### Scenario: Every site picked
- **WHEN** the user presses Select All
- **THEN** one line says "All job sites" in place of a pick for each site
