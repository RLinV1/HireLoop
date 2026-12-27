## ADDED Requirements

### Requirement: Admins see how many jobs each public list gave

Scrape Health SHALL show, for Simplify and for Jobright, the number of open
jobs whose `source` names that list. A list with no open job SHALL show 0. A
job that belongs to a company's board SHALL NOT be counted for a list.

#### Scenario: Open list jobs
- **WHEN** Simplify gave two open jobs and one closed job, and Jobright gave none
- **THEN** Scrape Health shows 2 open jobs for Simplify and 0 for Jobright

#### Scenario: A board also has the job
- **WHEN** a board read finds a job a list also names
- **THEN** the job is not in that list's count
