## MODIFIED Requirements

### Requirement: The Tracker has a Board View
The Tracker SHALL open on Board View, beside List View and Card View, with one
column per stage from In Progress to Rejected. The search, filters and sort
SHALL apply to it. A card SHALL show the job's whole title.

#### Scenario: Opening the Tracker
- **WHEN** the applicant opens the Tracker from the sidebar
- **THEN** each application shows as a card in its stage's column

#### Scenario: Two jobs with nearly the same title
- **WHEN** two jobs at one company differ only at the end of a long title
- **THEN** each card shows its whole title

#### Scenario: A narrow screen
- **WHEN** the columns are wider than the screen
- **THEN** the board scrolls sideways inside itself and the page does not

### Requirement: In Progress holds every job not applied to yet
The Tracker SHALL show a saved job, a form started with the extension and a
job in Auto Apply as In Progress, and SHALL have no Saved stage.

#### Scenario: Saving a job
- **WHEN** the applicant saves a job on the Jobs page
- **THEN** the Tracker shows it in In Progress

#### Scenario: A job in Auto Apply
- **WHEN** the applicant queues a job for Auto Apply
- **THEN** the Tracker shows it in In Progress until it is applied to

#### Scenario: An old link to Saved
- **WHEN** the applicant opens `/applications?stage=saved`
- **THEN** the In Progress jobs show

## ADDED Requirements

### Requirement: Applications are selected and deleted together
Board View and List View SHALL let the applicant select applications, and Board View SHALL select every shown application in a column with one press. The selection SHALL offer Status and Delete at every stage. Delete SHALL ask first, then remove the applications with their events and answers, and SHALL keep the resumes sent. HireLoop SHALL NOT offer a deleted job that was applied to as a match or queue it in a batch.

#### Scenario: Selecting a column
- **WHEN** the applicant presses the box in the Applied column's header
- **THEN** every shown card in Applied is selected and no other is

#### Scenario: Deleting an application
- **WHEN** the applicant selects an applied job, presses Delete and confirms
- **THEN** it leaves the Tracker, and the resume sent stays in Documents

#### Scenario: Never applying twice
- **WHEN** a deleted job the applicant had applied to is still open and fits them
- **THEN** Swipe and Start Auto Apply leave it out, and the applicant can still queue it by hand
