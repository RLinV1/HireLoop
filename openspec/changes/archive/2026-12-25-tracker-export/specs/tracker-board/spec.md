## ADDED Requirements

### Requirement: The Tracker exports the shown applications as CSV
The Tracker SHALL offer Export CSV, which downloads `hireloop-applications-YYYY-MM-DD.csv` with the columns Company, Title, Location, Stage, Saved, Applied, Link and Resume Sent for the applications the search and filters show, in the layout's order. The file SHALL be UTF-8 with a byte order mark, with CRLF rows and RFC 4180 quoting. Dates SHALL be YYYY-MM-DD in the viewer's time zone. Link SHALL hold only the employer's http or https link of an open posting.

#### Scenario: Export a filtered list
- **WHEN** the user filters the Tracker and presses Export CSV
- **THEN** the file holds only the shown applications, in the order shown

#### Scenario: A cell that looks like a formula
- **WHEN** a cell starts with =, +, -, @, a tab or a carriage return
- **THEN** it is written with a leading single quote

#### Scenario: Nothing shown
- **WHEN** no application is shown
- **THEN** Export CSV is disabled and its accessible name says no applications are shown
