## MODIFIED Requirements

### Requirement: Statistics come from the applications list

The app SHALL show how many jobs the applicant applied to in total and in the last 7 days, how many are queued, need them and are in progress, the share that heard back and the share that reached an interview, applications per week for 8 weeks, and the count at each stage.

#### Scenario: Rates with no applications

- **WHEN** the applicant has applied to nothing
- **THEN** the rates show no value instead of 0%

#### Scenario: An application in progress

- **WHEN** the extension filled a job's form and the applicant hasn't submitted it
- **THEN** Statistics counts it under In progress

## ADDED Requirements

### Requirement: Turning the phone and Back keep the user in place

Turning the phone SHALL keep the HireLoop tab's page as it was, without reloading it. Back on the Swipe or Statistics tab SHALL go to the HireLoop tab instead of closing the app.

#### Scenario: Rotation on the HireLoop tab

- **WHEN** the applicant turns the phone while a website page is open
- **THEN** the same page stays open in the same in-app view

#### Scenario: Back on Statistics

- **WHEN** the applicant presses Back on the Statistics tab
- **THEN** the HireLoop tab is shown and the app stays open
