## ADDED Requirements

### Requirement: Admins see activity totals
The admin page SHALL show totals of users online (last 5 minutes), active (last 24 hours) and new (last 7 days), forms filled and applications sent (last 30 days) and jobs in progress. It SHALL NOT show who did what.

#### Scenario: An admin opens the page
- **WHEN** an admin opens the Admin page
- **THEN** the six totals show above the tabs

#### Scenario: A Workday walk
- **WHEN** one Workday application is filled over several steps
- **THEN** Forms Filled counts it once

#### Scenario: The totals can't be read
- **WHEN** the request for the totals fails
- **THEN** each tile shows a dash and the rest of the page works

#### Scenario: Someone who is not an admin
- **WHEN** any other user asks the API for the totals
- **THEN** the API refuses
