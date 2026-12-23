## MODIFIED Requirements

### Requirement: Statistics come from the applications list

The app SHALL show how many jobs the applicant applied to in total and in the last 7 days, how many are queued, need them and are in progress, the share that heard back and the share that reached an interview, applications per week for 8 weeks, and the count at each stage. A saved job SHALL count as In progress, as the web app's Tracker shows it, and there SHALL be no Saved row.

#### Scenario: Rates with no applications

- **WHEN** the applicant has applied to nothing
- **THEN** the rates show no value instead of 0%

#### Scenario: An application in progress

- **WHEN** the extension filled a job's form and the applicant hasn't submitted it
- **THEN** Statistics counts it under In progress

#### Scenario: A saved job

- **WHEN** the applicant has one job saved and one started
- **THEN** Statistics shows two In progress and no Saved row

## ADDED Requirements

### Requirement: An Android card names the posting's site

A card in the Android app SHALL name the site its application link opens, as the web app's job card does: the hiring system or job site when the host is one HireLoop knows, else "Company Site", and nothing for a link that isn't a web address.

#### Scenario: A Greenhouse posting

- **WHEN** a match's link is on `boards.greenhouse.io`
- **THEN** its card says "Greenhouse" beside when it was posted
