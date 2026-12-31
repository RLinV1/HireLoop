## ADDED Requirements

### Requirement: Labels and statistics read only the stages
The API SHALL offer the applicant's applications as job id, stage and applied date alone, to that applicant only. The website's job buttons and the phones' statistics SHALL read that, not the full list. A phone SHALL read the full list from a server without the route.

#### Scenario: Statistics on a current server
- **WHEN** the Auto Apply tab loads its statistics
- **THEN** the app asks for the stages only

#### Scenario: Statistics on an older server
- **WHEN** the server has no stages route
- **THEN** the app counts from the full list and shows the same numbers
