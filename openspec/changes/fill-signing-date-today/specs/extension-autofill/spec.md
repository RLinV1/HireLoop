## ADDED Requirements

### Requirement: A Workday signing date gets today's date
On a Workday step, a date asked only as "Date", "Today's Date", "Current Date", "Date Signed" or "Signature Date" SHALL get today's date in the month, day and year boxes, for the applicant to check. Any other date SHALL be left alone.

#### Scenario: The signing date is filled
- **WHEN** a Workday Self Identify step has a required date labelled "Date" beside Name
- **THEN** its boxes hold today's month, day and year, and the result asks the applicant to check it

#### Scenario: Other dates stay empty
- **WHEN** a Workday date is labelled "Date of Birth" or "Available start date"
- **THEN** its boxes stay empty
