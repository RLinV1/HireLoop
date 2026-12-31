## ADDED Requirements

### Requirement: Notes on an application
An application's page SHALL have a Notes box for up to 5,000 characters of plain text, saved while the person types and when they leave the box. A save that fails SHALL say so and keep the text, with Try Again. Only the applicant SHALL see the notes. Deleting the application SHALL delete them.

#### Scenario: Write a note
- **WHEN** the person types in Notes and stops
- **THEN** the note is saved with no button to press, and it is there when they come back

#### Scenario: The save fails
- **WHEN** the server cannot be reached
- **THEN** the text stays in the box and the page offers Try Again

## MODIFIED Requirements

### Requirement: The Tracker exports the shown applications as CSV
The Tracker SHALL offer Export CSV, which downloads `hireloop-applications-YYYY-MM-DD.csv` with the columns Company, Title, Location, Stage, Saved, Applied, Link, Resume Sent and Notes for the applications the search and filters show, in the layout's order. The file SHALL be UTF-8 with a byte order mark, with CRLF rows and RFC 4180 quoting. Dates SHALL be YYYY-MM-DD in the viewer's time zone. Link SHALL hold only the employer's http or https link of an open posting.

#### Scenario: Export a filtered list
- **WHEN** the user filters the Tracker and presses Export CSV
- **THEN** the file holds only the shown applications, in the order shown

#### Scenario: A cell that looks like a formula
- **WHEN** a cell starts with =, +, -, @, a tab or a carriage return
- **THEN** it is written with a leading single quote

#### Scenario: Nothing shown
- **WHEN** no application is shown
- **THEN** Export CSV is disabled and its accessible name says no applications are shown
