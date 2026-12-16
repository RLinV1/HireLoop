## ADDED Requirements

### Requirement: A hiring system's form page is the job it belongs to
HireLoop SHALL treat an Ashby posting and its `/application` page as the same
job, and a Lever posting and its `/apply` page as the same job.

#### Scenario: Filling a saved Ashby job
- **WHEN** the applicant saved an Ashby job and presses Fill on its form
- **THEN** that job moves to In Progress and no second one is added

#### Scenario: Another site's apply page
- **WHEN** a company's own site has a page ending in `/apply`
- **THEN** its link is compared whole, as before
