## ADDED Requirements

### Requirement: Applications can be imported from a CSV
The Tracker SHALL import a CSV of up to 500 rows. It SHALL match the company, title, link, stage and applied date columns, let the person change the match, and show each row before adding any. A row with no company, title or web link, one already on the Tracker and one listed twice SHALL be left out with the reason. An application past saved SHALL keep its stage. The file SHALL be read in the browser only.

#### Scenario: Import from another tracker
- **WHEN** the person picks a CSV whose columns are Company Name, Job Title, Job URL, Status and Applied Date, and confirms
- **THEN** each row with a link is on the Tracker at its stage with its applied date

#### Scenario: The same file again
- **WHEN** the person imports a file they already imported
- **THEN** its rows are shown as already on the Tracker and nothing changes

#### Scenario: The daily limit is reached
- **WHEN** the import passes the day's limit part way
- **THEN** it stops, says how many rows were not tried, and the same file can be imported again later
